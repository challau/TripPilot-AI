import { CircleAlert, LoaderCircle } from 'lucide-react';

export function Loading({ children = 'Loading…' }) {
  return <p role="status" className="feedback"><LoaderCircle className="spin" size={19} aria-hidden="true" />{children}</p>;
}

export function ErrorNotice({ message }) {
  return message ? <p role="alert" className="notice error"><CircleAlert size={18} aria-hidden="true" />{message}</p> : null;
}

export function EmptyState({ icon: Icon, title, children }) {
  return <div className="empty-state">
    {Icon && <span className="tile-icon"><Icon size={24} aria-hidden="true" /></span>}
    <h3>{title}</h3>
    {children}
  </div>;
}
