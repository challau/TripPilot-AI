import photos from './photos.json';

export function guidePhoto(guide) {
  return photos[guide.slug] ? '/images/places/' + guide.slug + '.jpg' : guide.images?.[0];
}
