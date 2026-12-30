import { useState } from 'react';
import PageTitle from '../../components/app/PageTitle.jsx';
import LoadState from '../../components/app/LoadState.jsx';
import ProductForm from '../../components/app/ProductForm.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { useWorkspaceContext } from '../../hooks/WorkspaceContext.jsx';
import { createProduct, updateProduct, deleteProduct } from '../../services/data.js';
import { formatNaira } from '../../lib/format.js';

export default function Products() {
  const { data, loading, error, reload } = useWorkspaceContext();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState('');
  const products = data?.products ?? [];

  const add = async (values) => {
    const res = await createProduct(values);
    if (!res.error) {
      setAdding(false);
      await reload();
    }
    return res;
  };

  const save = (id) => async (values) => {
    const res = await updateProduct(id, values);
    if (!res.error) {
      setEditingId(null);
      await reload();
    }
    return res;
  };

  const remove = async (product) => {
    if (!window.confirm(`Delete “${product.name}”? Past orders keep their records.`)) return;
    const res = await deleteProduct(product.id);
    setMessage(res.error ? res.error.message : '');
    await reload();
  };

  return (
    <>
      <PageTitle
        title="Products"
        subtitle="Your stock list. Stock goes down when you record an order."
        action={!adding && <Button onClick={() => { setAdding(true); setEditingId(null); }}>Add product</Button>}
      />
      {message && <Notice tone="warning" role="alert">{message}</Notice>}
      {adding && <ProductForm businessId={data?.business?.id} submitLabel="Add product" onSubmit={add} onCancel={() => setAdding(false)} />}
      <LoadState loading={loading} error={error}>
        {products.length === 0 && !adding ? (
          <section className="card panel empty">
            <h2>No products yet</h2>
            <p>Add the things you sell, with their price and how many you have. Then you can record orders.</p>
            <div><Button onClick={() => setAdding(true)}>Add your first product</Button></div>
          </section>
        ) : (
          <ul className="rows">
            {products.map((p) =>
              editingId === p.id ? (
                <li key={p.id}>
                  <ProductForm businessId={data?.business?.id} initial={p} submitLabel="Save changes" onSubmit={save(p.id)} onCancel={() => setEditingId(null)} />
                </li>
              ) : (
                <li key={p.id} className="card rowcard">
                  {p.image_url && <img src={p.image_url} alt="" className="rowcard__thumb" />}
                  <div className="rowcard__main">
                    <p className="rowcard__title">{p.name}</p>
                    <p className="rowcard__sub">
                      Price {formatNaira(p.price)}
                      {Number(p.cost_price) > 0 && ` · Cost ${formatNaira(p.cost_price)}`}
                    </p>
                  </div>
                  <div className="rowcard__side">
                    <strong>{p.stock} in stock</strong>
                    {p.stock <= p.reorder_at && <Badge tone={p.stock === 0 ? 'red' : 'amber'}>{p.stock === 0 ? 'Out of stock' : 'Low stock'}</Badge>}
                  </div>
                  <div className="rowcard__actions">
                    <Button size="sm" variant="secondary" onClick={() => { setEditingId(p.id); setAdding(false); }}>Edit</Button>
                    <Button size="sm" variant="ghost" onClick={() => remove(p)}>Delete</Button>
                  </div>
                </li>
              ),
            )}
          </ul>
        )}
      </LoadState>
    </>
  );
}
