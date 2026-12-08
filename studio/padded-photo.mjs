import sharp from 'sharp';
import { socialArtSize, socialBackground, socialHeight, socialWidth } from './assets/social-preview.js';

export async function paddedPhoto(original) {
  const { data, info } = await sharp(original, { limitInputPixels: 24_000_000 }).autoOrient()
    .resize(socialArtSize, socialArtSize, { fit: 'inside', withoutEnlargement: true })
    .flatten({ background: socialBackground }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return sharp({ create: { width: socialWidth, height: socialHeight, channels: 3, background: socialBackground } })
    .composite([{ input: data, raw: { width: info.width, height: info.height, channels: info.channels }, gravity: 'centre' }])
    .jpeg({ quality: 90, chromaSubsampling: '4:4:4' }).toBuffer();
}
