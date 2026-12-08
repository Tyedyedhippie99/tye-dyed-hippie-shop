export const socialWidth = 1200;
export const socialHeight = 630;
export const socialInset = 24;
export const socialArtSize = socialHeight - socialInset * 2;
export const socialBackground = '#fff';
export const socialPhotoPath = id => `/social-preview/v1/${id}.jpg`;

export function productShareTitle(name, size, price) {
  return [name, size && `Size ${size}`, price].filter(Boolean).join(' · ');
}
