import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { handleOrderRequest } from './api.js';
import { previewDatabase } from './preview-db.mjs';

const origin = 'https://apparel-integration.test';
const key = 'isolated-integration-test-token'.repeat(3);
const first = '13000000-0000-4000-8000-000000000001';
const second = '13000000-0000-4000-8000-000000000002';
const firstPhoto = '14000000-0000-4000-8000-000000000001';
const secondPhoto = '14000000-0000-4000-8000-000000000002';

async function setup(t) {
  const path = await mkdtemp(join(tmpdir(), 'tdh-tracker-test-'));
  t.after(() => rm(path, { recursive:true, force:true }));
  const { database } = previewDatabase(path);
  const env = { SITE_ORIGIN:origin, APPAREL_SYNC_SECRET:key, ORDERS_DB:database,
    ORDER_CATALOG:{ priced:true, designs:[], shares:[], photos:[], categories:[] } };
  const services = { demo:true, owner:()=>true, send:async ()=>'captured-test-email' };
  const jobs = [];
  function request(path, data, secret) {
    const headers = new Headers({ Origin:origin });
    if (secret) headers.set('Authorization', 'Bearer '+secret);
    const body = data instanceof FormData ? data : data == null ? undefined : JSON.stringify(data);
    if (typeof body === 'string') headers.set('Content-Type', 'application/json');
    return handleOrderRequest(new Request(origin+path,{method:body?'POST':'GET',headers,body}), env,
      {waitUntil:promise=>jobs.push(promise)}, services);
  }
  async function listing(id, count, isUnique=false) {
    const photo = { id:id===first?firstPhoto:secondPhoto, mime:'image/jpeg', alt:'Existing shop image' };
    const slug = id===first?'test-shirt':'second-shirt';
    await database.prepare(`INSERT INTO shop_listings (id, slug, created_at, updated_at, status, name, description,
       product, design, size, quantity, price, custom, edit_key, photo_ids) VALUES (?, ?, 1, 1, ?, ?, ?, 'shirt',
       'spiral', 'M', ?, 4500, 0, ?, ?)`).bind(id,slug,count?'available':'sold','Isolated shirt','Test description',count,id,JSON.stringify([photo])).run();
    if(isUnique) await database.prepare('INSERT INTO shop_tracker_policy VALUES (?,1)').bind(id).run();
  }
  async function order(id, quantity, extras={}) {
    const details={productId:'shirt', product:'Shirt', designId:'spiral', size:'M', quantity, ...extras};
    const management={productionStatus:'Details and Price Confirmed',outcome:'Open',artwork:quantity*4500};
    await database.prepare('INSERT INTO orders (id,request_key,created_at,customer,details,management) VALUES (?,?,1,?,?,?)')
      .bind(id,crypto.randomUUID(),JSON.stringify({name:'Isolated customer'}),JSON.stringify(details),JSON.stringify(management)).run();
  }
  return { database, env, listing, order, jobs, request, bridge:(path,data)=>request('/api/apparel-sync/v1/'+path,data,key) };
}

test('catalog and orders require a private key; zero stock does not stop a reproducible shirt', async t=>{
  const h=await setup(t);
  await h.listing(first,0);
  await h.listing(second,1,true);
  assert.equal((await h.request('/api/apparel-sync/v1/orders')).status,403);
  assert.equal((await h.request('/api/apparel-sync/v1/orders',null,'wrong')).status,403);
  const feed=await(await h.bridge('catalog')).json();
  assert.deepEqual(feed.listings.map(({quantity,custom,oneOfAKind})=>[quantity,custom,oneOfAKind]),[[0,true,false],[1,false,true]]);
  const available=await h.request('/api/custom/config?listing=piece:test-shirt');
  assert.equal(available.status,200);
  assert.equal((await h.request('/api/custom/config?listing=piece:second-shirt')).status,409);
  const form=new FormData();
  for(const [name,value] of Object.entries({requestKey:crypto.randomUUID(), pricingVersion:'0', listing:'piece:test-shirt',
    name:'Isolated tester',email:'test@example.test',phone:'555-010-1234',contact:'Email',product:'shirt',design:'spiral',
    size:'M',quantity:'3',fulfillment:'Local pickup',payment:'Venmo'})) form.set(name,value);
  assert.equal((await h.request('/api/custom/requests',form)).status,201);
  await Promise.all(h.jobs);
});

test('accepted custom order claims exact eligible stock once and releases it on cancellation',async t=>{
  const h=await setup(t);
  await h.listing(first,1);
  await h.listing(second,1,true);
  const id='TDH-A100000000000001';
  await h.order(id,3);
  const attempts=await Promise.all(Array.from({length:3},()=>h.bridge('allocate',{id})));
  for(const response of attempts) assert.equal(response.status,200);
  const orders=await(await h.bridge('orders')).json();
  assert.equal(orders.orders[0].allocation.quantity,1);
  assert.equal((await h.database.prepare('SELECT quantity FROM shop_listings WHERE id=?').bind(first).first()).quantity,0);
  assert.equal((await h.database.prepare('SELECT quantity FROM shop_listings WHERE id=?').bind(second).first()).quantity,1);
  await h.database.prepare("UPDATE orders SET management=json_set(management,'$.outcome','Cancelled'),version=version+1 WHERE id=?").bind(id).run();
  await Promise.all([h.bridge('allocate',{id}),h.bridge('allocate',{id})]);
  assert.equal((await h.database.prepare('SELECT quantity FROM shop_listings WHERE id=?').bind(first).first()).quantity,1);
});

test('the last one-of-a-kind item can be claimed only once including retries and simultaneous sales',async t=>{
  const h=await setup(t);
  await h.listing(first,1,true);
  const sale={id:crypto.randomUUID(),items:[{listing:first,quantity:1}]};
  const results=await Promise.all([h.bridge('stock-sale',sale),h.bridge('stock-sale',{...sale,id:crypto.randomUUID()})]);
  assert.equal(results.filter(item=>item.status===200).length,1);
  assert.equal(results.filter(item=>item.status===409).length,1);
  const won=results[0].status===200?sale.id:(await h.database.prepare('SELECT id FROM shop_tracker_movements').first()).id;
  assert.equal((await h.bridge('stock-sale',{...sale,id:won})).status,200);
  assert.equal((await h.request('/api/custom/config?listing=piece:test-shirt&intent=ready')).status,409);
});

test('publication retries reuse the listing ID and preserve the one-of-a-kind decision',async t=>{
  const h=await setup(t);
  const form=new FormData();
  for(const [name,value] of Object.entries({editKey:crypto.randomUUID(), name:'Draft test', description:'Isolated draft',
    product:'shirt',design:'spiral',status:'draft',price:'45',quantity:'0',oneOfAKind:'true'})) form.set(name,value);
  const result=await h.bridge('publish',form);
  assert.equal(result.status,201);
  const retry=await h.bridge('publish',form);
  assert.equal(retry.status,200);
  const item=(await retry.json()).listing;
  assert.equal(item.oneOfAKind,true);
  assert.equal(item.custom,false);
});

test('an exact match can span multiple listings and a custom request keeps selected options', async t=>{
  const h=await setup(t);
  await h.listing(first,1);
  await h.listing(second,2);
  const exact='TDH-A100000000000002';
  const custom='TDH-A100000000000003';
  await h.order(exact,4);
  await h.order(custom,2,{colors:'Custom burgundy',special:'Keep the original pale stripes'});
  assert.equal((await h.bridge('allocate',{id:exact})).status,200);
  assert.equal((await h.bridge('allocate',{id:custom})).status,200);
  const {orders}=await(await h.bridge('orders')).json();
  assert.equal(orders[0].allocation.quantity,3);
  assert.equal(orders[0].allocation.allocations.length,2);
  assert.equal(orders[1].allocation,null);
  assert.equal(orders[1].details.colors,'Custom burgundy');
  assert.equal(orders[1].details.special,'Keep the original pale stripes');
});

test('refund records retry safely and cannot exceed confirmed receipts or quantities', async t=>{
  const h=await setup(t);
  const id='TDH-A100000000000004';
  await h.order(id,2);
  await h.database.prepare("INSERT INTO payments VALUES (?,?,'Venmo',10000,1,1)").bind(crypto.randomUUID(),id).run();
  const refund={id:'a'.repeat(32), date:'2026-12-09', net:4500, tax:500, quantity:1, method:'Venmo'};
  assert.equal((await h.bridge('refund',{order:id,refund})).status,200);
  assert.equal((await h.bridge('refund',{order:id,refund})).status,200);
  assert.equal((await h.bridge('refund',{order:id,refund:{...refund,id:'b'.repeat(32),net:4501}})).status,409);
  const {orders}=await(await h.bridge('orders')).json();
  assert.equal(orders[0].refunds.length,1);
  assert.equal(orders[0].refunds[0].net,4500);
});


test('signed requests authorize the exact operation, reject replays and disable the bearer fallback', async t => {
  const h = await setup(t);
  const load = async (path, message, headers, override) => handleOrderRequest(
    new Request((override || origin) + path, {method:message ? 'POST' : 'GET', body:message, headers}),
    h.env, {waitUntil:()=>{}});
  const keys = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
  h.env.APPAREL_SYNC_PUBLIC_KEY = Buffer.from(await crypto.subtle.exportKey('raw', keys.publicKey)).toString('base64url');
  const data = id => JSON.stringify({id});
  const id = 'TDH-A100000000000010';
  await h.order(id, 1);
  const route = '/api/apparel-sync/v1/allocate';
  const sign = async (path, body, time = Math.floor(Date.now()/1000)) => {
    const nonce = crypto.randomUUID();
    const digest = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body || ''))).toString('hex');
    const payload = new TextEncoder().encode([body?'POST':'GET', path, time, nonce, digest].join('\n'));
    const signature = Buffer.from(await crypto.subtle.sign('Ed25519', keys.privateKey, payload)).toString('base64url');
    return {'Content-Type':'application/json','X-Apparel-Time':String(time),'X-Apparel-Nonce':nonce,'X-Apparel-Signature':signature};
  };
  const headers = await sign(route, data(id));
  assert.equal((await load(route, data('TDH-A100000000000011'), headers)).status, 403);
  assert.equal((await load(route, data(id), headers)).status, 200);
  assert.equal((await load(route, data(id), headers)).status, 403);
  const orders = '/api/apparel-sync/v1/orders?after=';
  assert.equal((await load(orders, undefined, await sign(orders))).status, 200);
  assert.equal((await load(orders, undefined, await sign(orders, undefined, Math.floor(Date.now()/1000)-180))).status, 403);
  assert.equal((await load(orders, undefined, await sign(orders), 'https://elsewhere.test')).status, 403);
  assert.equal((await h.bridge('orders')).status, 403);
});
