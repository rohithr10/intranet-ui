import React, { useState } from 'react';
import { Loader2, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { api, ApiError, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useOptions } from '../lib/options';
import { useToast } from '../lib/toast';
import { usePaginatedList, useResource } from './components/useResource';
import {
  ConfirmDialog,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  PageHeader,
  Pagination,
  SearchInput,
  Spinner,
  StatusPill,
  Toggle,
  useDebounced,
} from './components/ui';
import { PERMISSIONS } from './permissions';
import type { ActiveStatus, ApplicationOption, OptionType, Service } from '../types/api';

const TYPES: OptionType[] = ['boolean', 'text', 'number', 'select', 'multiselect', 'json'];

interface FormState {
  name: string;
  key: string;
  description: string;
  type: OptionType;
  module: string;
  service: string;
  isPublic: boolean;
  status: ActiveStatus;
  choicesText: string;
  defaultText: string;
  min: string;
  max: string;
  pattern: string;
  required: boolean;
}

const EMPTY: FormState = {
  name: '',
  key: '',
  description: '',
  type: 'text',
  module: 'general',
  service: '',
  isPublic: false,
  status: 'active',
  choicesText: '',
  defaultText: '',
  min: '',
  max: '',
  pattern: '',
  required: false,
};

/**
 * Application Options. Editing a value here changes the running application:
 * the portal reads the same options through /api/public/options, so a changed
 * headline or page size is visible on the next portal load.
 */
export function OptionsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const portalOptions = useOptions();

  const [search, setSearch] = useState('');
  const [module, setModule] = useState('');
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search);

  const list = usePaginatedList<ApplicationOption>('/options', {
    page,
    limit: 25,
    search: debouncedSearch || undefined,
    module: module || undefined,
    type: type || undefined,
  });
  const services = useResource<{ items: Service[] }>('/services?limit=100', can(PERMISSIONS.SERVICES_VIEW));

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ApplicationOption | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ApplicationOption | null>(null);
  const [busy, setBusy] = useState(false);
  const [savingValueFor, setSavingValueFor] = useState<string | null>(null);

  /** Writes a single option value — the common case, straight from the table. */
  async function saveValue(option: ApplicationOption, value: unknown) {
    setSavingValueFor(option._id);
    try {
      await api.patch(`/options/${option._id}/value`, { value });
      toast.success(`${option.name} updated`);
      list.reload();
      // Re-read the public options so this admin session sees the new value too.
      portalOptions.reload();
    } catch (err) {
      toast.error(errorMessage(err, 'The option could not be saved'));
      list.reload();
    } finally {
      setSavingValueFor(null);
    }
  }

  function openCreate() {
    setForm(EMPTY);
    setFormError(null);
    setFieldError(null);
    setCreating(true);
  }

  function openEdit(option: ApplicationOption) {
    setForm({
      name: option.name,
      key: option.key,
      description: option.description ?? '',
      type: option.type,
      module: option.module ?? 'general',
      service: option.service?._id ?? '',
      isPublic: option.isPublic,
      status: option.status,
      choicesText: (option.choices ?? []).map((choice) => `${choice.label}=${choice.value}`).join('\n'),
      defaultText: serialise(option.type, option.defaultValue),
      min: option.validation?.min != null ? String(option.validation.min) : '',
      max: option.validation?.max != null ? String(option.validation.max) : '',
      pattern: option.validation?.pattern ?? '',
      required: Boolean(option.validation?.required),
    });
    setFormError(null);
    setFieldError(null);
    setEditing(option);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    setFieldError(null);

    let defaultValue: unknown;
    try {
      defaultValue = parse(form.type, form.defaultText);
    } catch (err) {
      setFieldError('defaultValue');
      setFormError(errorMessage(err, 'The default value is not valid for this type'));
      setSaving(false);
      return;
    }

    const choices = form.choicesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [label, value] = line.split('=');
        return { label: (label ?? '').trim(), value: (value ?? label ?? '').trim() };
      })
      .filter((choice) => choice.label && choice.value);

    try {
      const payload = {
        name: form.name,
        key: form.key,
        description: form.description,
        type: form.type,
        defaultValue,
        module: form.module || 'general',
        service: form.service || null,
        isPublic: form.isPublic,
        status: form.status,
        choices,
        validation: {
          min: form.min === '' ? null : Number(form.min),
          max: form.max === '' ? null : Number(form.max),
          pattern: form.pattern || null,
          required: form.required,
        },
      };

      if (creating) {
        await api.post('/options', { ...payload, value: defaultValue });
        toast.success(`${form.name} was created`);
      } else if (editing) {
        await api.put(`/options/${editing._id}`, payload);
        toast.success(`${form.name} was updated`);
      }
      setCreating(false);
      setEditing(null);
      list.reload();
      portalOptions.reload();
    } catch (err) {
      setFormError(errorMessage(err, 'The option could not be saved'));
      if (err instanceof ApiError && err.field) setFieldError(err.field);
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.delete(`/options/${deleting._id}`);
      toast.success(`${deleting.name} was deleted`);
      setDeleting(null);
      list.reload();
    } catch (err) {
      toast.error(errorMessage(err, 'The option could not be deleted'));
    } finally {
      setBusy(false);
    }
  }

  const dialogOpen = creating || Boolean(editing);
  const modules = [...new Set((list.data?.items ?? []).map((option) => option.module))].sort();

  return (
    <>
      <PageHeader
        eyebrow="CONFIGURATION"
        title="Application Options"
        description="Feature flags, labels and limits the portal reads at runtime. Secrets belong in environment variables, not here."
        actions={
          can(PERMISSIONS.OPTIONS_CREATE) ? (
            <button className="primary" onClick={openCreate}>
              <Plus size={15} /> New option
            </button>
          ) : null
        }
      />

      <div className="admin-filters">
        <SearchInput
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Search options…"
          label="Search options"
        />
        <select aria-label="Filter by module" value={module} onChange={(event) => setModule(event.target.value)}>
          <option value="">All modules</option>
          {modules.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <select aria-label="Filter by type" value={type} onChange={(event) => setType(event.target.value)}>
          <option value="">All types</option>
          {TYPES.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      {list.error ? (
        <ErrorState message={list.error} onRetry={list.reload} />
      ) : list.loading && !list.data ? (
        <Spinner label="Loading options…" />
      ) : list.data && list.data.items.length === 0 ? (
        <EmptyState title="No options found" description="Create one to make part of the portal configurable." />
      ) : (
        <div className="options-list">
          {list.data?.items.map((option) => (
            <article className="option-row" key={option._id}>
              <div className="option-meta">
                <strong>{option.name}</strong>
                <code>{option.key}</code>
                {option.description && <p>{option.description}</p>}
                <span className="option-tags">
                  <span className="pill pill-neutral">{option.type}</span>
                  <span className="pill pill-neutral">{option.module}</span>
                  {option.isPublic && <span className="pill pill-good">public</span>}
                  <StatusPill status={option.status} />
                </span>
              </div>

              <div className="option-value">
                <OptionValueEditor
                  option={option}
                  disabled={!can(PERMISSIONS.OPTIONS_EDIT) || savingValueFor === option._id}
                  onSave={(value) => void saveValue(option, value)}
                />
                {savingValueFor === option._id && <Loader2 size={14} className="spin" />}
              </div>

              <div className="option-actions">
                {can(PERMISSIONS.OPTIONS_EDIT) && (
                  <>
                    <button
                      className="icon-button"
                      aria-label={`Reset ${option.name} to its default`}
                      title="Reset to default"
                      onClick={() => void saveValue(option, option.defaultValue)}
                    >
                      <RotateCcw size={15} />
                    </button>
                    <button className="icon-button" aria-label={`Edit ${option.name}`} onClick={() => openEdit(option)}>
                      <Pencil size={15} />
                    </button>
                  </>
                )}
                {can(PERMISSIONS.OPTIONS_DELETE) && (
                  <button
                    className="icon-button danger-ghost"
                    aria-label={`Delete ${option.name}`}
                    onClick={() => setDeleting(option)}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {list.data && (
        <Pagination
          page={list.data.page}
          totalPages={list.data.totalPages}
          total={list.data.total}
          onChange={setPage}
          busy={list.loading}
        />
      )}

      {dialogOpen && (
        <Dialog
          wide
          title={creating ? 'New option' : `Edit ${editing?.name}`}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          footer={
            <>
              <button
                className="ghost"
                onClick={() => {
                  setCreating(false);
                  setEditing(null);
                }}
                disabled={saving}
              >
                Cancel
              </button>
              <button className="primary" type="submit" form="option-form" disabled={saving}>
                {saving ? <Loader2 size={15} className="spin" /> : null} {creating ? 'Create option' : 'Save option'}
              </button>
            </>
          }
        >
          <form id="option-form" onSubmit={save} className="form-grid">
            <Field label="Name" required>
              <input required minLength={2} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </Field>
            <Field
              label="Key"
              required
              hint='Looks like "portal.hero_title". Keys that look like credentials are rejected.'
              error={fieldError === 'key' ? formError ?? undefined : undefined}
            >
              <input
                required
                value={form.key}
                onChange={(event) => setForm({ ...form, key: event.target.value })}
                disabled={Boolean(editing)}
              />
            </Field>

            <Field label="Description">
              <textarea rows={2} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
            </Field>

            <Field label="Type" required>
              <select
                value={form.type}
                onChange={(event) => setForm({ ...form, type: event.target.value as OptionType })}
                disabled={Boolean(editing)}
              >
                {TYPES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Module">
              <input value={form.module} onChange={(event) => setForm({ ...form, module: event.target.value })} />
            </Field>

            <Field label="Attached service" hint="Optional — groups the option with a service.">
              <select value={form.service} onChange={(event) => setForm({ ...form, service: event.target.value })}>
                <option value="">None</option>
                {(services.data?.items ?? []).map((service) => (
                  <option key={service._id} value={service._id}>
                    {service.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              label="Default value"
              hint={hintFor(form.type)}
              error={fieldError === 'defaultValue' ? formError ?? undefined : undefined}
            >
              {form.type === 'json' ? (
                <textarea
                  rows={4}
                  className="mono"
                  value={form.defaultText}
                  onChange={(event) => setForm({ ...form, defaultText: event.target.value })}
                />
              ) : (
                <input value={form.defaultText} onChange={(event) => setForm({ ...form, defaultText: event.target.value })} />
              )}
            </Field>

            {(form.type === 'select' || form.type === 'multiselect') && (
              <Field label="Choices" hint="One per line, as label=value.">
                <textarea
                  rows={4}
                  className="mono"
                  value={form.choicesText}
                  onChange={(event) => setForm({ ...form, choicesText: event.target.value })}
                />
              </Field>
            )}

            {(form.type === 'number' || form.type === 'text') && (
              <>
                <Field label="Minimum" hint={form.type === 'text' ? 'Minimum length' : 'Minimum value'}>
                  <input type="number" value={form.min} onChange={(event) => setForm({ ...form, min: event.target.value })} />
                </Field>
                <Field label="Maximum" hint={form.type === 'text' ? 'Maximum length' : 'Maximum value'}>
                  <input type="number" value={form.max} onChange={(event) => setForm({ ...form, max: event.target.value })} />
                </Field>
              </>
            )}

            {form.type === 'text' && (
              <Field label="Pattern" hint="Optional regular expression the value must match.">
                <input className="mono" value={form.pattern} onChange={(event) => setForm({ ...form, pattern: event.target.value })} />
              </Field>
            )}

            <div className="form-row-toggles">
              <span className="toggle-row">
                <Toggle
                  checked={form.isPublic}
                  onChange={(value) => setForm({ ...form, isPublic: value })}
                  label="Readable by the public portal"
                />
                <span>Readable by the public portal (never enable this for anything sensitive)</span>
              </span>
              <span className="toggle-row">
                <Toggle
                  checked={form.required}
                  onChange={(value) => setForm({ ...form, required: value })}
                  label="A value is required"
                />
                <span>A value is required</span>
              </span>
              <span className="toggle-row">
                <Toggle
                  checked={form.status === 'active'}
                  onChange={(value) => setForm({ ...form, status: value ? 'active' : 'inactive' })}
                  label="Active"
                />
                <span>Active</span>
              </span>
            </div>

            {formError && !fieldError && (
              <p className="form-error" role="alert">
                {formError}
              </p>
            )}
          </form>
        </Dialog>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete option"
          message={
            <>
              <strong>{deleting.name}</strong> (<code>{deleting.key}</code>) will be deleted. Anything reading
              it falls back to its built-in default.
            </>
          }
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDeleting(null)}
          busy={busy}
        />
      )}
    </>
  );
}

/** The right editor for each option type, saving on blur or on change. */
function OptionValueEditor({
  option,
  disabled,
  onSave,
}: {
  option: ApplicationOption;
  disabled: boolean;
  onSave: (value: unknown) => void;
}) {
  const [draft, setDraft] = useState(() => serialise(option.type, option.value ?? option.defaultValue));
  const [error, setError] = useState<string | null>(null);

  if (option.type === 'boolean') {
    return (
      <Toggle
        checked={Boolean(option.value)}
        onChange={(value) => onSave(value)}
        label={option.name}
        disabled={disabled}
      />
    );
  }

  if (option.type === 'select') {
    return (
      <select
        aria-label={option.name}
        disabled={disabled}
        value={String(option.value ?? '')}
        onChange={(event) => onSave(event.target.value)}
      >
        {(option.choices ?? []).map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </select>
    );
  }

  if (option.type === 'multiselect') {
    const current = Array.isArray(option.value) ? (option.value as string[]) : [];
    return (
      <div className="checkbox-list compact">
        {(option.choices ?? []).map((choice) => (
          <label key={choice.value}>
            <input
              type="checkbox"
              disabled={disabled}
              checked={current.includes(choice.value)}
              onChange={(event) =>
                onSave(
                  event.target.checked
                    ? [...current, choice.value]
                    : current.filter((value) => value !== choice.value),
                )
              }
            />
            <span>{choice.label}</span>
          </label>
        ))}
      </div>
    );
  }

  const commit = () => {
    try {
      onSave(parse(option.type, draft));
      setError(null);
    } catch (err) {
      setError(errorMessage(err, 'Not a valid value'));
    }
  };

  return (
    <>
      {option.type === 'json' ? (
        <textarea
          aria-label={option.name}
          rows={3}
          className="mono"
          disabled={disabled}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
        />
      ) : (
        <input
          aria-label={option.name}
          type={option.type === 'number' ? 'number' : 'text'}
          disabled={disabled}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commit();
            }
          }}
        />
      )}
      {error && <small className="field-error">{error}</small>}
    </>
  );
}

function serialise(type: OptionType, value: unknown): string {
  if (value === null || value === undefined) return '';
  if (type === 'json') return JSON.stringify(value, null, 2);
  return String(value);
}

function parse(type: OptionType, raw: string): unknown {
  const text = raw.trim();
  switch (type) {
    case 'number': {
      if (text === '') return null;
      const value = Number(text);
      if (Number.isNaN(value)) throw new Error('Enter a number');
      return value;
    }
    case 'boolean':
      return text === 'true';
    case 'json': {
      if (text === '') return {};
      try {
        return JSON.parse(text);
      } catch {
        throw new Error('Enter valid JSON');
      }
    }
    case 'multiselect':
      return text ? text.split(',').map((part) => part.trim()) : [];
    default:
      return raw;
  }
}

function hintFor(type: OptionType): string {
  switch (type) {
    case 'boolean':
      return 'Enter true or false.';
    case 'number':
      return 'Enter a number.';
    case 'json':
      return 'Enter a JSON object or array.';
    case 'multiselect':
      return 'Comma-separated list of choice values.';
    default:
      return 'Plain text.';
  }
}
