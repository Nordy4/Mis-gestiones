import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Check, CheckCheck, Pencil, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { Screen } from '@/core/components/Screen';
import { Button, IconButton } from '@/core/components/Button';
import { EmptyState } from '@/core/components/EmptyState';
import { ConfirmSheet } from '@/core/components/Sheet';
import { extractUrl, safeHttpUrl } from '@/core/lib/links';
import { comprasRepo, useProducts } from '../data/hooks';
import type { Product } from '../data/types';
import { ProductSheet } from '../components/ProductSheet';

function ProductRow({
  p,
  onEdit,
  selecting,
  checked,
  onToggle,
}: {
  p: Product;
  onEdit: () => void;
  selecting: boolean;
  checked: boolean;
  onToggle: () => void;
}) {
  // Solo enlaces e imágenes http(s): nunca `javascript:` ni otros esquemas (XSS).
  const href = safeHttpUrl(p.url);
  const image = safeHttpUrl(p.imageUrl);
  const content = (
    <>
      <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface">
        {image ? (
          <img src={image} alt="" loading="lazy" className="size-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          <ShoppingBag className="size-6 text-muted" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 leading-snug font-semibold">{p.title || p.site}</span>
        <span className="block truncate text-sm text-muted">{href ? p.site : 'Enlace no válido'}</span>
      </span>
    </>
  );
  if (selecting) {
    return (
      <li>
        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          onClick={onToggle}
          className="flex min-h-11 w-full items-center gap-3 py-3 text-left active:opacity-70"
        >
          <span
            className={`grid size-6 shrink-0 place-items-center rounded-md border-2 ${
              checked ? 'border-accent bg-accent text-accent-ink' : 'border-muted'
            }`}
          >
            {checked && <Check className="size-4" strokeWidth={3} />}
          </span>
          {content}
        </button>
      </li>
    );
  }
  return (
    <li className="flex items-center gap-3 py-3">
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-w-0 flex-1 items-center gap-3 active:opacity-70"
        >
          {content}
        </a>
      ) : (
        <span className="flex min-w-0 flex-1 items-center gap-3">{content}</span>
      )}
      <IconButton label={`Editar ${p.title}`} onClick={onEdit} className="size-9">
        <Pencil className="size-4" />
      </IconButton>
    </li>
  );
}

/** Lista de productos guardados. Recibe también los enlaces compartidos desde otras apps. */
export function ProductsScreen() {
  const products = useProducts();
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState<{ url: string; title: string } | null>(null);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  // Compra realizada: modo selección con todo marcado de inicio.
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [bulkError, setBulkError] = useState(false);
  // Identifica la selección en curso: una eliminación lenta no debe cerrar una selección nueva.
  const selectionId = useRef(0);

  const startPurchase = () => {
    selectionId.current++;
    setSelected(new Set((products ?? []).map((p) => p.id)));
    setSelecting(true);
  };
  const stopPurchase = () => {
    selectionId.current++;
    setBulkError(false);
    setSelecting(false);
    setSelected(new Set());
  };
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  // Solo cuentan los que siguen existiendo (otro dispositivo puede haber borrado alguno).
  const selectedIds = (products ?? []).filter((p) => selected.has(p.id)).map((p) => p.id);

  // Si la lista se vacía (p. ej. otro dispositivo borra todo), se sale del modo selección.
  useEffect(() => {
    if (selecting && products && products.length === 0) {
      setSelecting(false);
      setSelected(new Set());
      setConfirmBulk(false);
      selectionId.current++;
    }
  }, [selecting, products]);

  // Enlace compartido (Android → Compartir → Mi Vida): ?url=&title=&text=
  useEffect(() => {
    const shared = params.get('url') || params.get('text') || params.get('title');
    if (!shared) return;
    const text = params.get('text') ?? '';
    const url = (params.get('url') || extractUrl(text) || extractUrl(params.get('title')) || '').trim();
    const title = (params.get('title') || text.replace(url, '')).replace(/\s+/g, ' ').trim();
    setAdding({ url, title });
    setParams({}, { replace: true });
  }, [params, setParams]);

  return (
    <Screen
      title="Compras"
      subtitle="Productos guardados"
      backTo="/"
      footer={
        selecting ? (
          <div className="flex gap-2">
            <Button size="lg" variant="secondary" onClick={stopPurchase}>
              Cancelar
            </Button>
            <Button
              size="lg"
              block
              variant="danger"
              disabled={selectedIds.length === 0}
              onClick={() => setConfirmBulk(true)}
            >
              <Trash2 className="size-5" /> Eliminar ({selectedIds.length})
            </Button>
          </div>
        ) : (
          <Button size="lg" block onClick={() => setAdding({ url: '', title: '' })}>
            <Plus className="size-5" /> Añadir enlace
          </Button>
        )
      }
    >
      {products && products.length > 0 && !selecting && (
        <button
          type="button"
          onClick={startPurchase}
          className="mb-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface font-semibold text-accent active:opacity-70"
        >
          <CheckCheck className="size-5" /> Compra realizada
        </button>
      )}
      {selecting && bulkError && (
        <p role="alert" className="mb-2 rounded-xl bg-danger/15 px-3 py-2 text-sm text-danger">
          No se pudieron eliminar los productos. Inténtalo de nuevo.
        </p>
      )}
      {selecting && (
        <p className="mb-1 flex items-center gap-2 text-sm text-muted">
          Desmarca lo que no hayas comprado; se eliminará lo marcado.
        </p>
      )}

      {products && products.length === 0 && (
        <EmptyState icon={ShoppingBag} title="Aún no has guardado nada">
          En la tienda o en el navegador pulsa Compartir → Mi Vida, o añade el enlace con el botón de abajo.
        </EmptyState>
      )}

      {products && products.length > 0 && (
        <ul className="divide-y divide-border/60 border-b border-border/60">
          {products.map((p) => (
            <ProductRow
              key={p.id}
              p={p}
              onEdit={() => setEditing(p)}
              selecting={selecting}
              checked={selected.has(p.id)}
              onToggle={() => toggle(p.id)}
            />
          ))}
        </ul>
      )}

      <ProductSheet
        open={adding !== null}
        initial={adding}
        onSubmit={(input) => comprasRepo.addProduct(input).then(() => undefined)}
        onClose={() => setAdding(null)}
      />
      <ProductSheet
        open={editing !== null}
        product={editing}
        onSubmit={(input) => comprasRepo.updateProduct(editing!.id, input)}
        onDelete={() => {
          setDeleting(editing);
          setEditing(null);
        }}
        onClose={() => setEditing(null)}
      />
      <ConfirmSheet
        open={confirmBulk}
        title="¿Eliminar los productos marcados?"
        message={`Se eliminarán ${selectedIds.length} producto${selectedIds.length === 1 ? '' : 's'} de la lista.`}
        confirmLabel="Eliminar"
        danger
        onConfirm={async () => {
          const id = selectionId.current;
          try {
            setBulkError(false);
            await comprasRepo.deleteProducts(selectedIds);
            if (selectionId.current === id) stopPurchase();
          } catch (e) {
            if (selectionId.current !== id) return;
            // Sigue en modo selección para poder reintentar.
            console.error('No se pudieron eliminar los productos', e);
            setBulkError(true);
          }
        }}
        onClose={() => setConfirmBulk(false)}
      />
      <ConfirmSheet
        open={deleting !== null}
        title="¿Borrar este producto?"
        message={deleting?.title}
        confirmLabel="Borrar"
        danger
        onConfirm={() => deleting && comprasRepo.deleteProduct(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </Screen>
  );
}
