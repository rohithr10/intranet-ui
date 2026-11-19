import { useEffect, useState } from 'react';
import { Mail, Search } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { Modal } from './Modal';
import type { DirectoryPerson } from '../types/api';

type Field = 'Name' | 'Department' | 'Country';

const FIELD_PARAM: Record<Field, 'name' | 'department' | 'country'> = {
  Name: 'name',
  Department: 'department',
  Country: 'country',
};

/** The people directory, searched on the server against active accounts. */
export function PeopleDialog({ title, onClose }: { title: string; onClose: () => void }) {
  const [field, setField] = useState<Field>('Name');
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [people, setPeople] = useState<DirectoryPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    api
      .get<{ people: DirectoryPerson[] }>(
        '/public/directory',
        { search: debounced || undefined, field: FIELD_PARAM[field] },
        controller.signal,
      )
      .then((data) => {
        setPeople(data.people);
        setError(null);
      })
      .catch((err) => {
        if ((err as Error)?.name === 'AbortError') return;
        setError(errorMessage(err, 'The directory could not be loaded'));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [debounced, field]);

  return (
    <Modal title={title} onClose={onClose}>
      <div className="people-search">
        <select aria-label="Search type" value={field} onChange={(event) => setField(event.target.value as Field)}>
          <option>Name</option>
          <option>Department</option>
          <option>Country</option>
        </select>
        <label className="searchbox">
          <Search size={18} />
          <input
            aria-label="Search people"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search by ${field.toLowerCase()}…`}
          />
        </label>
      </div>

      <p className="demo-note">
        {loading ? 'Searching the directory…' : `${people.length} ${people.length === 1 ? 'person' : 'people'}`}
      </p>

      {error && <p className="empty">{error}</p>}

      {people.map((person) => (
        <div className="person" key={person.id}>
          <span className="person-avatar">{person.initials}</span>
          <div>
            <strong>{person.name}</strong>
            <small>
              {[person.jobTitle, person.department, person.country].filter(Boolean).join(' · ')}
            </small>
          </div>
          <Mail size={19} />
        </div>
      ))}

      {!loading && !error && people.length === 0 && <p className="empty">No people found.</p>}
    </Modal>
  );
}
