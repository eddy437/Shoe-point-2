import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Check, ClipboardList, CreditCard, Download, Package, Pencil, Plus, Printer, RefreshCw, Search, Settings, Trash2, TrendingUp, Warehouse, X } from 'lucide-react'
import { settings as defaults, type Product } from '../data/store'

type Section = 'Overview' | 'Orders' | 'Catalog' | 'Inventory' | 'Reports' | 'Settings' | 'Expenses'
type OrderRow = { id: number; orderNumber: string; customerName: string; phone: string; city: string; status: string; paymentMethod: 'cod' | 'advance'; paymentStatus: string; paymentReference: string | null; subtotal: number; createdAt: string }
type OrderDetail = OrderRow & { email: string | null; address: string; province: string; notes: string; delivery: number; advancePaid: number; items: { name: string; sku: string; size: string; quantity: number; unitPrice: number; unitCost: number }[] }
type InventoryRow = { variantId: string; productId: string; name: string; sku: string; size: string; colour: string; stock: number; lowStockThreshold: number }
type Expense = { id: number; category: string; amount: number; description: string; occurredOn: string }
type Report = { revenue: number; orders: number; costOfGoods: number; discounts: number; deliveryCost: number; grossProfit: number; expenses: number; netProfit: number; margin: number }
type StoreSettings = typeof defaults
type ProductDraft = { name: string; nameUr: string; slug: string; sku: string; department: string; category: string; type: string; price: string; cost: string; compareAt: string; description: string; descriptionUr: string; image: string; image2: string; alt: string; colour: string; swatch: string; material: string; badge: string; sizes: string; stocks: string; status: 'draft' | 'published' | 'archived' }

const emptyDraft: ProductDraft = { name: '', nameUr: '', slug: '', sku: '', department: 'Men', category: 'Sneakers', type: 'Shoes', price: '', cost: '', compareAt: '', description: '', descriptionUr: '', image: '', image2: '', alt: '', colour: 'Black', swatch: '#171717', material: '', badge: '', sizes: '39, 40, 41, 42, 43, 44', stocks: '0, 0, 0, 0, 0, 0', status: 'published' }
const sections: Section[] = ['Overview', 'Orders', 'Catalog', 'Inventory', 'Reports', 'Expenses', 'Settings']
const today = new Date()
const todayIso = today.toISOString().slice(0, 10)
const todayLabel = today.toLocaleDateString('en-PK', { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase()
const money = (value: number) => new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 }).format(value)
const escapeHtml = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;')
const toCsv = (rows: (string | number)[][]) => rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\r\n')

async function adminRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase()
  const headers = new Headers(init.headers)
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrfResponse = await fetch('/api/admin/csrf-token')
    if (!csrfResponse.ok) throw new Error('Your staff session expired. Sign in again.')
    const csrf = await csrfResponse.json() as { token: string }
    headers.set('X-CSRF-Token', csrf.token)
  }
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const response = await fetch(path, { ...init, headers })
  const data = await response.json().catch(() => ({})) as { error?: string }
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status})`)
  return data as T
}

function downloadCsv(filename: string, rows: (string | number)[][]): void {
  const link = document.createElement('a')
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }))
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function printOrder(order: OrderDetail): void {
  const printWindow = window.open('', '_blank', 'width=800,height=700')
  if (!printWindow) throw new Error('Allow pop-ups to print the order slip.')
  printWindow.opener = null
  const rows = order.items.map((item) => `<tr><td>${escapeHtml(item.name)}<small>SKU ${escapeHtml(item.sku)} · Size ${escapeHtml(item.size)}</small></td><td>${item.quantity}</td><td>${money(item.unitPrice)}</td><td>${money(item.unitPrice * item.quantity)}</td></tr>`).join('')
  printWindow.document.write(`<!doctype html><html><head><title>Order ${escapeHtml(order.orderNumber)}</title><style>body{font:14px Arial,sans-serif;max-width:760px;margin:40px auto;color:#111}header{display:flex;justify-content:space-between;border-bottom:2px solid #111;padding-bottom:15px}h1{font-size:22px}table{width:100%;border-collapse:collapse;margin:25px 0}th,td{text-align:left;padding:10px 6px;border-bottom:1px solid #ddd}small{display:block;color:#666;margin-top:5px}.address{line-height:1.6}.total{text-align:right;font-size:18px;font-weight:bold}@media print{body{margin:10mm}}</style></head><body><header><div><h1>SHOE POINT · DELIVERY SLIP</h1><div>Order ${escapeHtml(order.orderNumber)}</div></div><div>${escapeHtml(order.createdAt)}</div></header><h2>${escapeHtml(order.customerName)}</h2><p class="address">${escapeHtml(order.phone)}<br>${escapeHtml(order.address)}<br>${escapeHtml(order.city)}, ${escapeHtml(order.province)}</p><table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table><p class="total">Subtotal ${money(order.subtotal)}<br>Delivery ${money(order.delivery)}<br>Total ${money(order.subtotal + order.delivery)}</p><p>Payment: ${escapeHtml(order.paymentMethod.toUpperCase())} · ${escapeHtml(order.paymentStatus)}</p><script>window.onload=()=>window.print()</script></body></html>`)
  printWindow.document.close()
}

function SectionTitle({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return <div className="admin-module-title"><div><p className="eyebrow">STORE MANAGEMENT</p><h1>{title}</h1><p>{description}</p></div>{action}</div>
}

export default function AdminWorkspace({ onSignOut, onProductsChanged }: { onSignOut: () => void; onProductsChanged: () => Promise<void> }) {
  const [section, setSection] = useState<Section>('Overview')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [selectedOrder, setSelectedOrder] = useState<OrderDetail | null>(null)
  const [orderSearch, setOrderSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [products, setProducts] = useState<Product[]>([])
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft)
  const [editingProduct, setEditingProduct] = useState<string | null>(null)
  const [inventory, setInventory] = useState<InventoryRow[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [report, setReport] = useState<Report | null>(null)
  const [period, setPeriod] = useState('30')
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(defaults)
  const [paymentReference, setPaymentReference] = useState('')
  const [expenseForm, setExpenseForm] = useState({ category: 'other', amount: '', description: '', occurredOn: todayIso })

  const refreshProducts = async () => {
    setProducts(await adminRequest<Product[]>('/api/admin/products'))
    await onProductsChanged()
  }
  const refreshOrders = async () => setOrders(await adminRequest<OrderRow[]>(`/api/admin/orders?status=${encodeURIComponent(statusFilter)}&search=${encodeURIComponent(orderSearch)}`))
  const refreshInventory = async () => setInventory(await adminRequest<InventoryRow[]>('/api/admin/inventory'))
  const refreshExpenses = async () => setExpenses(await adminRequest<Expense[]>('/api/admin/expenses'))
  const refreshReport = async () => {
    const end = new Date()
    const start = new Date()
    start.setDate(end.getDate() - Number(period) + 1)
    const from = start.toISOString().slice(0, 10)
    const to = end.toISOString().slice(0, 10)
    setReport(await adminRequest<Report>(`/api/admin/reports/summary?from=${from}&to=${to}`))
  }
  const refreshSettings = async () => {
    const data = await adminRequest<Partial<StoreSettings>>('/api/admin/settings')
    setStoreSettings({ ...defaults, ...data })
  }

  useEffect(() => {
    const load = async () => {
      try {
        if (section === 'Overview' || section === 'Reports') await Promise.all([refreshReport(), refreshOrders(), refreshInventory()])
        else if (section === 'Orders') await refreshOrders()
        else if (section === 'Catalog') await refreshProducts()
        else if (section === 'Inventory') await Promise.all([refreshInventory(), refreshProducts()])
        else if (section === 'Expenses') await refreshExpenses()
        else if (section === 'Settings') await refreshSettings()
      } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load this section.') }
    }
    void load()
  }, [section, statusFilter, orderSearch, period])

  const lowStock = useMemo(() => inventory.filter((item) => item.stock <= item.lowStockThreshold), [inventory])
  async function perform(action: () => Promise<void>, success: string): Promise<void> {
    setBusy(true); setError(''); setNotice('')
    try { await action(); setNotice(success) }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'The action failed.') }
    finally { setBusy(false) }
  }
  async function selectOrder(id: number): Promise<void> {
    await perform(async () => {
      const detail = await adminRequest<OrderDetail>(`/api/admin/orders/${id}`)
      setSelectedOrder(detail)
      setPaymentReference(detail.paymentReference ?? '')
    }, '')
  }
  async function changeStatus(status: string): Promise<void> {
    if (!selectedOrder) return
    await perform(async () => {
      await adminRequest(`/api/admin/orders/${selectedOrder.id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })
      const detail = await adminRequest<OrderDetail>(`/api/admin/orders/${selectedOrder.id}`)
      setSelectedOrder(detail)
      await refreshOrders()
    }, `Order moved to ${status}.`)
  }
  async function verifyPayment(status: 'verified' | 'rejected'): Promise<void> {
    if (!selectedOrder) return
    await perform(async () => {
      await adminRequest(`/api/admin/orders/${selectedOrder.id}/payment`, { method: 'POST', body: JSON.stringify({ status, reference: paymentReference }) })
      const detail = await adminRequest<OrderDetail>(`/api/admin/orders/${selectedOrder.id}`)
      setSelectedOrder(detail)
      await refreshOrders()
    }, `Advance payment ${status}.`)
  }
  async function submitProduct(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    await perform(async () => {
      const sizes = draft.sizes.split(',').map((value) => value.trim()).filter(Boolean)
      const stocks = draft.stocks.split(',').map((value) => Number(value.trim()))
      if (sizes.length !== stocks.length || stocks.some((value) => !Number.isInteger(value) || value < 0)) throw new Error('Enter one non-negative stock number for each comma-separated size.')
      const body = {
        ...draft, price: Number(draft.price), cost: Number(draft.cost), compareAt: draft.compareAt ? Number(draft.compareAt) : undefined,
        sizes, stocks, badge: draft.badge || undefined,
      }
      const path = editingProduct ? `/api/admin/products/${editingProduct}` : '/api/admin/products'
      await adminRequest(path, { method: editingProduct ? 'PUT' : 'POST', body: JSON.stringify(body) })
      setDraft(emptyDraft); setEditingProduct(null); await refreshProducts()
    }, editingProduct ? 'Product updated.' : 'Product added.')
  }
  async function editProduct(product: Product): Promise<void> {
    const detailed = product as Product & { cost?: number; status?: ProductDraft['status'] }
    let productVariants: InventoryRow[]
    try {
      productVariants = (await adminRequest<InventoryRow[]>('/api/admin/inventory')).filter((variant) => variant.productId === product.id)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load variant stock.')
      return
    }
    const sizes = productVariants.length ? productVariants.map((variant) => variant.size) : product.sizes
    setDraft({
      name: product.name, nameUr: product.nameUr ?? '', slug: product.slug, sku: product.sku, department: product.department, category: product.category,
      type: product.type, price: String(product.price), cost: String(detailed.cost ?? 0), compareAt: product.compareAt ? String(product.compareAt) : '',
      description: product.description, descriptionUr: product.descriptionUr ?? '', image: product.image, image2: product.image2, alt: product.alt, colour: product.colour,
      swatch: product.swatch, material: product.material, badge: product.badge ?? '',
      sizes: sizes.join(', '), stocks: productVariants.length ? productVariants.map((variant) => String(variant.stock)).join(', ') : sizes.map(() => '0').join(', '), status: detailed.status ?? 'published',
    })
    setEditingProduct(product.id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  async function archiveProduct(id: string): Promise<void> {
    if (!window.confirm('Archive this product? It will disappear from the storefront, while past order history remains intact.')) return
    await perform(async () => { await adminRequest(`/api/admin/products/${id}`, { method: 'DELETE' }); await refreshProducts() }, 'Product archived.')
  }
  async function adjustInventory(event: React.FormEvent<HTMLFormElement>, item: InventoryRow): Promise<void> {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const delta = Number(data.get('delta'))
    await perform(async () => {
      await adminRequest(`/api/admin/inventory/${item.variantId}/adjustments`, { method: 'POST', body: JSON.stringify({ delta, reason: data.get('reason'), note: data.get('note') }) })
      await refreshInventory()
    }, 'Inventory adjustment saved.')
  }
  async function saveExpense(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    await perform(async () => {
      await adminRequest('/api/admin/expenses', { method: 'POST', body: JSON.stringify({ ...expenseForm, amount: Number(expenseForm.amount) }) })
      setExpenseForm({ ...expenseForm, amount: '', description: '' })
      await refreshExpenses()
    }, 'Expense recorded.')
  }
  async function saveStoreSettings(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    await perform(async () => {
      const body = {
        announcement: storeSettings.announcement, address: storeSettings.address, phone: storeSettings.phone,
        whatsapp: storeSettings.whatsapp, hours: storeSettings.hours, freeDeliveryThreshold: Number(storeSettings.freeDeliveryThreshold),
        deliveryFee: Number(storeSettings.deliveryFee), advanceAmount: Number(storeSettings.advanceAmount), mapUrl: storeSettings.mapUrl,
      }
      const saved = await adminRequest<Partial<StoreSettings>>('/api/admin/settings', { method: 'PUT', body: JSON.stringify(body) })
      setStoreSettings({ ...defaults, ...saved })
    }, 'Store settings saved.')
  }
  function exportOrders(): void {
    downloadCsv('shoe-point-orders.csv', [['Order', 'Customer', 'Mobile', 'City', 'Status', 'Payment', 'Payment status', 'Total', 'Created'], ...orders.map((order) => [order.orderNumber, order.customerName, order.phone, order.city, order.status, order.paymentMethod, order.paymentStatus, order.subtotal, order.createdAt])])
  }
  function exportProducts(): void {
    downloadCsv('shoe-point-products.csv', [['SKU', 'Name', 'Slug', 'Department', 'Category', 'Price', 'Cost', 'Stock', 'Status'], ...products.map((product) => [product.sku, product.name, product.slug, product.department, product.category, product.price, (product as Product & { cost?: number }).cost ?? 0, product.stock, product.status ?? 'published'])])
  }
  function exportReport(): void {
    if (!report) return
    downloadCsv('shoe-point-profit-report.csv', [['Metric', 'Value (PKR)'], ['Revenue', report.revenue], ['Cost of goods', report.costOfGoods / 100], ['Discounts', report.discounts / 100], ['Delivery cost', report.deliveryCost / 100], ['Gross profit', report.grossProfit], ['Expenses', report.expenses], ['Net profit', report.netProfit], ['Margin %', report.margin], ['Orders', report.orders]])
  }
  async function signOut(): Promise<void> {
    await perform(async () => {
      const response = await fetch('/api/admin/csrf-token')
      const csrf = await response.json() as { token: string }
      await adminRequest('/api/admin/logout', { method: 'POST', headers: { 'X-CSRF-Token': csrf.token } })
      onSignOut()
    }, 'Signed out.')
  }

  return <main className="admin-page"><aside className="admin-sidebar"><a className="wordmark" href="/">SHOE<span>POINT</span><i>.</i></a><p className="eyebrow">YOUR STORE</p>{sections.map((item) => <button key={item} className={section === item ? 'current' : ''} onClick={() => { setSection(item); setSelectedOrder(null) }}><span>{item === 'Overview' ? <TrendingUp /> : item === 'Orders' ? <ClipboardList /> : item === 'Catalog' ? <Package /> : item === 'Inventory' ? <Warehouse /> : item === 'Settings' ? <Settings /> : item === 'Expenses' ? <CreditCard /> : <Download />}</span>{item}</button>)}<button className="admin-signout" onClick={() => void signOut()}>Sign out</button><a href="/">← Back to shop</a></aside><section className="admin-content"><header className="admin-top"><div><p className="eyebrow">{todayLabel}</p><h1>{section === 'Overview' ? 'Your store, at a glance.' : section}</h1></div><button className="button button-outline" disabled={busy} onClick={() => window.location.reload()}><RefreshCw size={15} /> Refresh</button></header>{error && <div className="admin-feedback error" role="alert">{error}</div>}{notice && <div className="admin-feedback success" role="status">{notice}</div>}
    {section === 'Overview' && <Overview report={report} orders={orders} lowStock={lowStock} onOrders={() => setSection('Orders')} onInventory={() => setSection('Inventory')} />}
    {section === 'Orders' && <OrdersView orders={orders} selectedOrder={selectedOrder} statusFilter={statusFilter} search={orderSearch} paymentReference={paymentReference} setStatusFilter={setStatusFilter} setSearch={setOrderSearch} setPaymentReference={setPaymentReference} onSelect={(id) => void selectOrder(id)} onStatus={(status) => void changeStatus(status)} onPayment={(status) => void verifyPayment(status)} onExport={exportOrders} onPrint={() => selectedOrder && printOrder(selectedOrder)} />}
    {section === 'Catalog' && <CatalogView products={products} draft={draft} setDraft={setDraft} editingProduct={editingProduct} busy={busy} onSubmit={(event) => void submitProduct(event)} onEdit={editProduct} onArchive={(id) => void archiveProduct(id)} onCancel={() => { setDraft(emptyDraft); setEditingProduct(null) }} onExport={exportProducts} />}
    {section === 'Inventory' && <InventoryView inventory={inventory} onAdjust={(event, item) => void adjustInventory(event, item)} />}
    {section === 'Reports' && <ReportsView report={report} period={period} setPeriod={setPeriod} onExport={exportReport} onPrint={() => window.print()} />}
    {section === 'Expenses' && <ExpensesView expenses={expenses} form={expenseForm} setForm={setExpenseForm} onSubmit={(event) => void saveExpense(event)} />}
    {section === 'Settings' && <SettingsView settings={storeSettings} setSettings={setStoreSettings} onSubmit={(event) => void saveStoreSettings(event)} busy={busy} />}
  </section></main>
}

function Overview({ report, orders, lowStock, onOrders, onInventory }: { report: Report | null; orders: OrderRow[]; lowStock: InventoryRow[]; onOrders: () => void; onInventory: () => void }) {
  return <><div className="admin-notice"><span>Store operations</span><p>Manage orders, products, inventory, expenses and store settings from the sidebar. Demo products are clearly marked.</p></div><div className="stat-grid">{[['Revenue', report ? money(report.revenue) : '—', 'Selected report period'], ['Orders', report?.orders ?? '—', 'Completed or active orders'], ['Net profit', report ? money(report.netProfit) : '—', 'After product cost and expenses'], ['Low stock', lowStock.length, 'Variants at or below threshold']].map(([label, value, note]) => <article key={label}><span>{label}</span><strong>{value}</strong><small>{note}</small></article>)}</div><div className="admin-bottom-grid"><article><div className="section-heading"><div><p className="eyebrow">LATEST ACTIVITY</p><h2>Recent orders</h2></div><button onClick={onOrders}>View all <ArrowRight size={14} /></button></div>{orders.slice(0, 5).map((order) => <div className="admin-list-row" key={order.id}><b>{order.orderNumber}</b><span>{order.customerName}</span><span>{order.status}</span><strong>{money(order.subtotal)}</strong></div>)}{orders.length === 0 && <p className="empty-admin">No orders yet.</p>}</article><article><div className="section-heading"><div><p className="eyebrow">STOCK WATCH</p><h2>Low inventory</h2></div><button onClick={onInventory}>Adjust stock <ArrowRight size={14} /></button></div>{lowStock.slice(0, 6).map((item) => <div className="admin-list-row" key={item.variantId}><b>{item.name}</b><span>{item.sku} · {item.size}</span><strong>{item.stock} left</strong></div>)}{lowStock.length === 0 && <p className="empty-admin">No low-stock variants.</p>}</article></div></>
}

function OrdersView(props: { orders: OrderRow[]; selectedOrder: OrderDetail | null; statusFilter: string; search: string; paymentReference: string; setStatusFilter: (value: string) => void; setSearch: (value: string) => void; setPaymentReference: (value: string) => void; onSelect: (id: number) => void; onStatus: (status: string) => void; onPayment: (status: 'verified' | 'rejected') => void; onExport: () => void; onPrint: () => void }) {
  const nextStatus: Record<string, string[]> = { Pending: ['Verified', 'Cancelled'], Verified: ['Dispatched', 'Cancelled'], Dispatched: ['Delivered', 'Returned'], Delivered: ['Returned'] }
  return <><SectionTitle title="Orders" description="Review fulfillment, payment status, customer details and printable slips." action={<button className="button button-outline" onClick={props.onExport}><Download size={15} /> Export CSV</button>} /><div className="admin-toolbar"><label className="admin-search"><Search size={16} /><input value={props.search} onChange={(e) => props.setSearch(e.target.value)} placeholder="Search number, customer, phone or city" /></label><select value={props.statusFilter} onChange={(e) => props.setStatusFilter(e.target.value)}><option value="">All statuses</option>{['Pending', 'Verified', 'Dispatched', 'Delivered', 'Cancelled', 'Returned'].map((status) => <option key={status}>{status}</option>)}</select></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Order</th><th>Customer</th><th>City</th><th>Total</th><th>Payment</th><th>Status</th><th /></tr></thead><tbody>{props.orders.map((order) => <tr key={order.id} className={props.selectedOrder?.id === order.id ? 'selected-row' : ''}><td><button className="table-link" onClick={() => props.onSelect(order.id)}>{order.orderNumber}</button><small>{new Date(order.createdAt).toLocaleDateString()}</small></td><td>{order.customerName}<small>{order.phone}</small></td><td>{order.city}</td><td>{money(order.subtotal)}</td><td><span className="status-pill">{order.paymentMethod === 'advance' ? `Advance · ${order.paymentStatus}` : 'COD'}</span></td><td>{order.status}</td><td><button className="button button-outline compact" onClick={() => props.onSelect(order.id)}>Details</button></td></tr>)}</tbody></table>{props.orders.length === 0 && <p className="empty-admin">No matching orders.</p>}</div>{props.selectedOrder && <article className="admin-detail-card"><div className="section-heading"><div><p className="eyebrow">ORDER DETAIL</p><h2>{props.selectedOrder.orderNumber}</h2></div><button className="button button-outline" onClick={props.onPrint}><Printer size={15} /> Print slip</button></div><div className="order-detail-grid"><p><b>Customer</b><br />{props.selectedOrder.customerName}<br />{props.selectedOrder.phone}<br />{props.selectedOrder.email ?? 'No email provided'}</p><p><b>Delivery address</b><br />{props.selectedOrder.address}<br />{props.selectedOrder.city}, {props.selectedOrder.province}</p><p><b>Payment</b><br />{props.selectedOrder.paymentMethod.toUpperCase()} · {props.selectedOrder.paymentStatus}<br />Ref: {props.selectedOrder.paymentReference ?? 'Not provided'}<br />Advance received: {money(props.selectedOrder.advancePaid)}</p><p><b>Order notes</b><br />{props.selectedOrder.notes || 'No notes'}</p></div><table className="admin-table"><thead><tr><th>Product</th><th>SKU / size</th><th>Qty</th><th>Unit price</th><th>Line total</th></tr></thead><tbody>{props.selectedOrder.items.map((item, index) => <tr key={`${item.sku}-${item.size}-${index}`}><td>{item.name}</td><td>{item.sku} · {item.size}</td><td>{item.quantity}</td><td>{money(item.unitPrice)}</td><td>{money(item.unitPrice * item.quantity)}</td></tr>)}</tbody></table><div className="order-action-row"><span>Current stage: <b>{props.selectedOrder.status}</b></span>{(nextStatus[props.selectedOrder.status] ?? []).map((status) => <button className="button button-black compact" key={status} onClick={() => props.onStatus(status)}>{status}</button>)}</div>{props.selectedOrder.paymentMethod === 'advance' && <div className="payment-verify"><label>Transaction reference<input value={props.paymentReference} onChange={(e) => props.setPaymentReference(e.target.value)} /></label><button className="button button-black compact" onClick={() => props.onPayment('verified')}><Check size={14} /> Verify payment</button><button className="button button-outline compact" onClick={() => props.onPayment('rejected')}>Reject</button></div>}</article>}</>
}

function CatalogView(props: { products: Product[]; draft: ProductDraft; setDraft: (draft: ProductDraft) => void; editingProduct: string | null; busy: boolean; onSubmit: (event: React.FormEvent<HTMLFormElement>) => void; onEdit: (product: Product) => void; onArchive: (id: string) => void; onCancel: () => void; onExport: () => void }) {
  const field = (key: keyof ProductDraft, label: string, type = 'text') => <label>{label}<input required={!['compareAt', 'badge', 'image2'].includes(key)} type={type} value={props.draft[key]} onChange={(e) => props.setDraft({ ...props.draft, [key]: e.target.value })} /></label>
  return <><SectionTitle title="Catalog" description="Create and edit products, variants, stock, price and storefront visibility." action={<button className="button button-outline" onClick={props.onExport}><Download size={15} /> Export CSV</button>} /><form className="admin-form-card" onSubmit={props.onSubmit}><div className="section-heading"><h2>{props.editingProduct ? 'Edit product' : 'Add a product'}</h2>{props.editingProduct && <button type="button" className="icon-btn" onClick={props.onCancel} aria-label="Cancel edit"><X /></button>}</div><div className="admin-form-grid">{field('name', 'Product name (English)')}{field('nameUr', 'Product name (Urdu)')}{field('slug', 'URL slug')}{field('sku', 'SKU')}{field('department', 'Department (Men/Women)')}{field('category', 'Category')}{field('type', 'Type')}{field('price', 'Price (Rs)', 'number')}{field('cost', 'Cost (Rs)', 'number')}{field('compareAt', 'Compare at (Rs)', 'number')}{field('colour', 'Colour')}{field('swatch', 'Colour swatch (#hex)')}{field('material', 'Material')}{field('image', 'Image URL', 'url')}{field('image2', 'Second image URL', 'url')}{field('alt', 'Image alt text')}{field('badge', 'Badge (optional)')}<label>Status<select value={props.draft.status} onChange={(e) => props.setDraft({ ...props.draft, status: e.target.value as ProductDraft['status'] })}><option value="published">Published</option><option value="draft">Draft</option><option value="archived">Archived</option></select></label><label>Sizes, comma-separated<input value={props.draft.sizes} onChange={(e) => props.setDraft({ ...props.draft, sizes: e.target.value })} required /></label><label>Stock per size, matching order<input value={props.draft.stocks} onChange={(e) => props.setDraft({ ...props.draft, stocks: e.target.value })} required /></label><label className="wide-field">Description (English)<textarea value={props.draft.description} onChange={(e) => props.setDraft({ ...props.draft, description: e.target.value })} required rows={3} /></label><label className="wide-field">Description (Urdu)<textarea dir="rtl" value={props.draft.descriptionUr} onChange={(e) => props.setDraft({ ...props.draft, descriptionUr: e.target.value })} rows={3} /></label></div><div className="admin-form-actions"><button disabled={props.busy} className="button button-black"><Plus size={15} />{props.editingProduct ? 'Save changes' : 'Create product'}</button>{props.editingProduct && <button type="button" className="button button-outline" onClick={props.onCancel}>Cancel</button>}</div></form><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Product</th><th>SKU</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead><tbody>{props.products.map((product) => <tr key={product.id}><td>{product.name}</td><td>{product.sku}</td><td>{product.category}</td><td>{money(product.price)}</td><td>{product.stock}</td><td>{product.status}</td><td>  <button className="icon-btn" aria-label={`Edit ${product.name}`} onClick={() => void props.onEdit(product)}><Pencil size={15} /></button><button className="icon-btn danger-icon" aria-label={`Archive ${product.name}`} onClick={() => props.onArchive(product.id)}><Trash2 size={15} /></button></td></tr>)}</tbody></table></div></>
}

function InventoryView({ inventory, onAdjust }: { inventory: InventoryRow[]; onAdjust: (event: React.FormEvent<HTMLFormElement>, item: InventoryRow) => void }) {
  return <><SectionTitle title="Inventory" description="Adjust per-size stock and review low-stock variants. Every adjustment is recorded." /><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Product / SKU</th><th>Size</th><th>Colour</th><th>Available</th><th>Adjustment</th></tr></thead><tbody>{inventory.map((item) => <tr key={item.variantId} className={item.stock <= item.lowStockThreshold ? 'low-stock-row' : ''}><td>{item.name}<small>{item.sku}</small></td><td>{item.size}</td><td>{item.colour}</td><td><b>{item.stock}</b>{item.stock <= item.lowStockThreshold && <small>Low stock</small>}</td><td><form className="inventory-adjust-form" onSubmit={(e) => onAdjust(e, item)}><input name="delta" type="number" required placeholder="+/- qty" aria-label="Stock change" /><select name="reason" aria-label="Adjustment reason"><option value="receive">Receive</option><option value="damage">Damage</option><option value="correction">Correction</option></select><input name="note" placeholder="Reason note" aria-label="Reason note" /><button className="button button-black compact">Save</button></form></td></tr>)}</tbody></table>{inventory.length === 0 && <p className="empty-admin">No active variants are in the catalog.</p>}</div></>
}

function ReportsView({ report, period, setPeriod, onExport, onPrint }: { report: Report | null; period: string; setPeriod: (period: string) => void; onExport: () => void; onPrint: () => void }) {
  return <><SectionTitle title="Reports" description="Period summary of order revenue, cost snapshots, delivery, expenses and profit." action={<div className="admin-report-actions"><select value={period} onChange={(e) => setPeriod(e.target.value)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last year</option></select><button className="button button-outline" onClick={onExport}><Download size={15} /> CSV</button><button className="button button-outline" onClick={onPrint}><Printer size={15} /> Print / PDF</button></div>} /><div className="stat-grid">{[['Revenue', report ? money(report.revenue) : '—'], ['Orders', report?.orders ?? '—'], ['Gross profit', report ? money(report.grossProfit) : '—'], ['Net profit', report ? money(report.netProfit) : '—'], ['Margin', report ? `${report.margin}%` : '—']].map(([label, value]) => <article key={label}><span>{label}</span><strong>{value}</strong><small>Selected date range</small></article>)}</div><div className="report-card"><h2>Profit calculation</h2>{[['Revenue', report?.revenue], ['Cost of goods', report ? -report.costOfGoods / 100 : undefined], ['Discounts', report ? -report.discounts / 100 : undefined], ['Delivery cost', report ? -report.deliveryCost / 100 : undefined], ['Gross profit', report?.grossProfit], ['Expenses', report ? -report.expenses : undefined], ['Net profit', report?.netProfit]].map(([label, value]) => <div className="admin-list-row" key={label}><span>{label}</span><strong>{typeof value === 'number' ? money(value) : '—'}</strong></div>)}</div><p className="admin-help">PDF export uses your browser’s print dialog. “Save as PDF” is available in the destination menu.</p></>
}

function ExpensesView({ expenses, form, setForm, onSubmit }: { expenses: Expense[]; form: { category: string; amount: string; description: string; occurredOn: string }; setForm: (form: { category: string; amount: string; description: string; occurredOn: string }) => void; onSubmit: (event: React.FormEvent<HTMLFormElement>) => void }) {
  return <><SectionTitle title="Expenses" description="Record business costs so net profit reports reflect operating expenses." /><form className="admin-form-card admin-expense-form" onSubmit={onSubmit}><label>Category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{['rent', 'ads', 'salaries', 'packaging', 'delivery', 'other'].map((category) => <option key={category}>{category}</option>)}</select></label><label>Amount (Rs)<input type="number" min="1" step="1" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label><label>Date<input type="date" required value={form.occurredOn} onChange={(e) => setForm({ ...form, occurredOn: e.target.value })} /></label><label>Description<input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label><button className="button button-black"><Plus size={15} /> Record expense</button></form><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Amount</th></tr></thead><tbody>{expenses.map((expense) => <tr key={expense.id}><td>{expense.occurredOn}</td><td>{expense.category}</td><td>{expense.description || '—'}</td><td>{money(expense.amount)}</td></tr>)}</tbody></table>{expenses.length === 0 && <p className="empty-admin">No expenses recorded.</p>}</div></>
}

function SettingsView({ settings: value, setSettings, onSubmit, busy }: { settings: StoreSettings; setSettings: (settings: StoreSettings) => void; onSubmit: (event: React.FormEvent<HTMLFormElement>) => void; busy: boolean }) {
  const text = (key: keyof StoreSettings, label: string) => <label>{label}<input required value={value[key] as string} onChange={(e) => setSettings({ ...value, [key]: e.target.value })} /></label>
  const amount = (key: 'freeDeliveryThreshold' | 'deliveryFee' | 'advanceAmount', label: string) => <label>{label}<input type="number" min="0" step="1" required value={value[key]} onChange={(e) => setSettings({ ...value, [key]: Number(e.target.value) })} /></label>
  return <><SectionTitle title="Store settings" description="Update public store details, delivery pricing, and advance booking amount." /><form className="admin-form-card" onSubmit={onSubmit}><div className="admin-form-grid">{text('announcement', 'Announcement bar')}{text('address', 'Store address')}{text('phone', 'Phone')}{text('whatsapp', 'WhatsApp number (digits only)')}{text('hours', 'Opening hours')}{text('mapUrl', 'Google Maps link')}{amount('freeDeliveryThreshold', 'Free delivery threshold (Rs)')}{amount('deliveryFee', 'Delivery fee (Rs)')}{amount('advanceAmount', 'Advance booking amount (Rs)')}</div><div className="admin-form-actions"><button className="button button-black" disabled={busy}><Check size={15} /> Save settings</button></div><p className="admin-help">Payment account numbers and gateway verification are intentionally not configured in this starter. Do not accept advance payments until your verified payment details and reconciliation workflow are in place.</p></form></>
}
