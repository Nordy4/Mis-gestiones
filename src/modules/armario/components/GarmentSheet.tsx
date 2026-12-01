import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { Sheet } from '@/core/components/Sheet';
import { Field } from '@/core/components/Field';
import { Button } from '@/core/components/Button';
import { armarioRepo, deletePhoto, savePhoto } from '../data/hooks';
import type { ClosetSection, Garment } from '../data/types';
import { squarePhoto, whiteBackgroundPhoto, type PhotoStep } from '../lib/photo';
import { GarmentPhoto } from './GarmentPhoto';
import { parseMoneyToCents } from '@/core/lib/format';
import { garmentLabel } from '../lib/label';

interface Props {
  open: boolean;
  sections: ClosetSection[];
  /** Si se pasa, edita esa prenda. */
  garment?: Garment | null;
  /** Sección elegida al añadir (p. ej. desde el "+" de una sección). */
  initialSectionId?: string | null;
  onDelete?: () => void;
  onClose: () => void;
}

type Mode = 'white' | 'original';

/** "4999" céntimos → "49,99" para el campo de precio. */
const centsToInput = (cents: number | null) => (cents === null ? '' : (cents / 100).toFixed(2).replace('.', ','));

/** Añadir o editar una prenda: foto (fondo blanco automático), sección, marca, talla y precio. */
export function GarmentSheet({ open, sections, garment, initialSectionId, onDelete, onClose }: Props) {
  const [sectionId, setSectionId] = useState('');
  const [brand, setBrand] = useState('');
  const [size, setSize] = useState('');
  const [price, setPrice] = useState('');
  const [original, setOriginal] = useState<Blob | null>(null);
  const [processed, setProcessed] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('white');
  const [step, setStep] = useState<PhotoStep | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  /** Solo vale el resultado del último procesado (si cambias de foto a medias). */
  const run = useRef(0);

  useEffect(() => {
    if (!open) return;
    setSectionId(garment?.sectionId ?? initialSectionId ?? sections[0]?.id ?? '');
    setBrand(garment?.brand ?? '');
    setSize(garment?.size ?? '');
    setPrice(centsToInput(garment?.priceCents ?? null));
    setOriginal(null);
    setProcessed(null);
    setMode('white');
    setStep(null);
    setNotice(null);
    setError(null);
    setSaving(false);
    run.current++;
    // `sections` cambia de referencia en cada lectura: solo importa al abrir.
  }, [open, garment, initialSectionId]);

  useEffect(() => {
    if (!processed) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(processed);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [processed]);

  async function processPhoto(file: Blob, wanted: Mode) {
    const id = ++run.current;
    setMode(wanted);
    setNotice(null);
    setError(null);
    setStep({ label: 'Preparando la foto…' });
    try {
      const out =
        wanted === 'white'
          ? await whiteBackgroundPhoto(file, (s) => id === run.current && setStep(s))
          : await squarePhoto(file);
      if (id === run.current) setProcessed(out);
    } catch (err) {
      console.error('[armario] foto', err);
      if (id !== run.current) return;
      if (wanted === 'white') {
        setNotice('No he podido quitar el fondo. Se guardará la foto tal cual (puedes reintentarlo).');
        try {
          const out = await squarePhoto(file);
          if (id === run.current) {
            setProcessed(out);
            setMode('original');
          }
        } catch {
          setError('No se ha podido abrir la imagen');
        }
      } else {
        setError('No se ha podido abrir la imagen');
      }
    } finally {
      if (id === run.current) setStep(null);
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setOriginal(file);
    void processPhoto(file, 'white');
  }

  const hasPhoto = !!processed || !!garment?.photoId;
  const priceCents = parseMoneyToCents(price);
  const priceInvalid = price.trim() !== '' && priceCents === null;
  const hasText = brand.trim() !== '' || size.trim() !== '' || priceCents !== null;
  const valid = !!sectionId && (hasPhoto || hasText) && !priceInvalid && !step && !saving;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    setError(null);
    try {
      const oldPhoto = garment?.photoId ?? null;
      const photoId = processed ? await savePhoto(processed) : oldPhoto;
      const input = { sectionId, photoId, brand, size, priceCents };
      if (garment) await armarioRepo.updateGarment(garment.id, input);
      else await armarioRepo.addGarment(input);
      if (processed && oldPhoto) await deletePhoto(oldPhoto);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se ha podido guardar');
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} title={garment ? 'Editar prenda' : 'Añadir prenda'} onClose={onClose}>
      <form className="max-h-[80vh] space-y-4 overflow-y-auto pb-1" onSubmit={submit}>
        <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={onPick} />
        <input ref={galleryInput} type="file" accept="image/*" className="hidden" onChange={onPick} />

        {/* Foto */}
        <div className="mx-auto w-full max-w-64">
          {step ? (
            <div className="grid aspect-square place-items-center rounded-xl bg-white/90 p-6 text-center text-black/70">
              <div>
                <Loader2 className="mx-auto mb-3 size-8 animate-spin text-accent-strong" />
                <p className="text-sm font-medium">{step.label}</p>
                {step.ratio !== undefined && (
                  <div className="mx-auto mt-3 h-1.5 w-40 overflow-hidden rounded-full bg-black/10">
                    <div className="h-full bg-accent-gradient" style={{ width: `${Math.round(step.ratio * 100)}%` }} />
                  </div>
                )}
              </div>
            </div>
          ) : previewUrl ? (
            <div className="aspect-square overflow-hidden rounded-xl bg-white">
              <img src={previewUrl} alt="Foto de la prenda" className="size-full object-contain" />
            </div>
          ) : garment?.photoId ? (
            <GarmentPhoto photoId={garment.photoId} alt={garmentLabel(garment) || 'Prenda'} />
          ) : (
            <div className="grid aspect-square place-items-center rounded-xl border-2 border-dashed border-border p-4 text-center text-sm text-muted">
              Haz una foto de la prenda: le pondré el fondo blanco automáticamente.
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" size="lg" onClick={() => cameraInput.current?.click()} disabled={!!step}>
            <Camera className="size-5" /> {hasPhoto ? 'Otra foto' : 'Hacer foto'}
          </Button>
          <Button variant="secondary" size="lg" onClick={() => galleryInput.current?.click()} disabled={!!step}>
            <ImagePlus className="size-5" /> Galería
          </Button>
        </div>

        {original && !step && (
          <div className="flex rounded-2xl bg-surface-2 p-1 text-sm font-medium" role="radiogroup" aria-label="Fondo">
            {(['white', 'original'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mode === m}
                onClick={() => mode !== m && void processPhoto(original, m)}
                className={`flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl ${
                  mode === m ? 'bg-accent-gradient text-white' : 'text-muted'
                }`}
              >
                {m === 'white' ? (
                  <>
                    {notice && <RefreshCw className="size-4" />} Fondo blanco
                  </>
                ) : (
                  'Foto original'
                )}
              </button>
            ))}
          </div>
        )}
        {notice && <p className="text-xs text-amber-300">{notice}</p>}

        {/* Sección */}
        <div>
          <span className="mb-1.5 block text-xs font-medium tracking-wide text-muted uppercase">Sección</span>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Sección">
            {sections.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={sectionId === s.id}
                onClick={() => setSectionId(s.id)}
                className={`h-11 rounded-full px-4 text-sm font-medium ${
                  sectionId === s.id ? 'bg-accent-gradient text-white' : 'bg-surface-2 text-text active:bg-white/15'
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>

        <Field
          label="Marca (opcional)"
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          placeholder="p. ej. Levi's"
          maxLength={60}
          autoCapitalize="words"
        />
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Talla (opcional)"
            value={size}
            onChange={(e) => setSize(e.target.value)}
            placeholder="M, 42…"
            maxLength={20}
            autoCapitalize="characters"
          />
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium tracking-wide text-muted uppercase">Precio (opcional)</span>
            <span
              className={`flex h-12 items-center rounded-xl border bg-bg px-3 focus-within:border-accent ${
                priceInvalid ? 'border-danger' : 'border-border'
              }`}
            >
              <input
                inputMode="decimal"
                enterKeyHint="done"
                aria-label="Precio, en euros"
                aria-invalid={priceInvalid}
                placeholder="0,00"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-text tabular-nums outline-none placeholder:text-muted/60"
              />
              <span className="text-muted">€</span>
            </span>
          </label>
        </div>
        {priceInvalid && <p className="-mt-2 text-xs text-danger">Escribe el precio como 49,99</p>}

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex gap-3 pt-1">
          {garment && onDelete && (
            <Button variant="danger" size="lg" onClick={onDelete} aria-label="Borrar prenda">
              <Trash2 className="size-5" />
            </Button>
          )}
          <Button type="submit" size="lg" block disabled={!valid}>
            {saving ? 'Guardando…' : garment ? 'Guardar' : 'Añadir al armario'}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
