import photos from '../utils/photos.json';

export default function PhotoCredits() {
  return <section className="shell page">
    <div className="page-heading"><h1>Photo credits</h1>
      <p>The mountain scene is an AI-generated illustration. The following travel photographs come from Wikimedia Commons. Images are scaled and cropped to fit their cards.</p>
    </div>
    <ul className="credit-list">{Object.entries(photos).sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([slug, image]) =>
      <li key={slug}>
        <img alt="" loading="lazy" src={'/images/places/' + slug + '.jpg'} />
        <div><a className="inline-link" href={image.page} target="_blank" rel="noreferrer">{image.name}</a><p>{image.author}</p></div>
        <a className="inline-link" href={image.licenseUrl} target="_blank" rel="noreferrer">{image.license}</a>
      </li>)}</ul>
  </section>;
}
