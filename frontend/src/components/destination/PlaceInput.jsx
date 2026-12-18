import { useId, useState } from 'react';
import { MapPin } from 'lucide-react';

export default function PlaceInput({ guides = [], value, onChange, name = 'destination', placeholder = 'Where to?', ...props }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const query = value.trim().toLowerCase();
  const matches = guides.filter(place => [place.name, place.country, ...place.interests]
    .some(term => term.toLowerCase().includes(query)))
    .sort((a, b) => Number(b.name.toLowerCase().startsWith(query)) - Number(a.name.toLowerCase().startsWith(query)))
    .slice(0, 5);
  const show = open && matches.length > 0;

  function select(place) {
    onChange(place.name);
    setActive(-1);
    setOpen(false);
  }

  function handleKeys(event) {
    if (event.key === 'Escape') setOpen(false);
    if (show && event.key === 'Enter' && matches[active]) {
      event.preventDefault();
      select(matches[active]);
    }
    if (matches.length && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      setOpen(true);
      const next = event.key === 'ArrowDown' ? active + 1 : active < 1 ? matches.length - 1 : active - 1;
      setActive(next % matches.length);
    }
  }

  return <span className="place-input">
    <input {...props} role="combobox" aria-autocomplete="list" aria-controls={show ? id : undefined}
      aria-expanded={show} aria-activedescendant={show && matches[active] ? id + '-' + active : undefined}
      name={name} value={value} placeholder={placeholder} autoComplete="off" maxLength={100}
      onFocus={() => { setOpen(true); setActive(-1); }} onBlur={() => setOpen(false)}
      onChange={event => { onChange(event.target.value); setActive(-1); setOpen(true); }} onKeyDown={handleKeys} />
    {show && <span role="listbox" id={id} className="place-options" aria-label="Suggested places">
      {matches.map((place, index) => <span role="option" aria-selected={active === index} id={id + '-' + index}
        key={place.slug} onMouseDown={event => event.preventDefault()} onClick={event => { event.preventDefault(); select(place); }}>
        <MapPin size={16} aria-hidden="true" /><span>{place.name}</span><small>{place.country}</small>
      </span>)}
    </span>}
  </span>;
}
