import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { BrowserRouter, Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { ArrowDown, ArrowRight, ArrowUpRight, Check, ChevronDown, ChevronLeft, ChevronRight, Heart, Menu, Minus, Plus, Search, ShoppingBag, SlidersHorizontal, Truck, X } from 'lucide-react'
import { categories, products, settings, type Product } from './data/store'
import AdminWorkspace from './admin/AdminWorkspace'
import { LanguageProvider } from './i18n'
import { useLanguage } from './useLanguage'
import './App.css'

type CartLine = { productId: string; quantity: number; size: string }
const formatPKR = (amount: number, language?: 'en' | 'ur') => {
  let locale = language ?? (document.documentElement.lang === 'ur' ? 'ur' : 'en')
  if (!language && locale === 'en') {
    try { if (localStorage.getItem('shoe-point-language') === 'ur') locale = 'ur' } catch { /* Use the document language when storage is unavailable. */ }
  }
  return new Intl.NumberFormat(locale === 'ur' ? 'ur-PK' : 'en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 }).format(amount)
}
const currentYear = new Date().getFullYear()
type StoreSettings = typeof settings
const StoreContext = createContext<{ products: Product[]; settings: StoreSettings; refreshProducts: () => Promise<void> }>({ products, settings, refreshProducts: async () => undefined })
const useStore = () => useContext(StoreContext)
const productName = (product: Product, language: 'en' | 'ur', t: (text: string) => string) => language === 'ur' && product.nameUr?.trim() ? product.nameUr : t(product.name)
const productDescription = (product: Product, language: 'en' | 'ur', t: (text: string) => string) => language === 'ur' && product.descriptionUr?.trim() ? product.descriptionUr : t(product.description)
const getCart = (): CartLine[] => {
  try { return JSON.parse(localStorage.getItem('shoe-point-cart') ?? '[]') as CartLine[] } catch { return [] }
}

function Header({ cartCount }: { cartCount: number }) {
  const store = useStore()
  const { language, t, toggleLanguage } = useLanguage()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const matches = store.products.filter((p) => `${p.name} ${p.nameUr ?? ''}`.toLowerCase().includes(query.toLowerCase())).slice(0, 4)
  return <>
    <div className="announcement"><span>{t(store.settings.announcement)}</span><Link to="/category/sale">{t('Shop the edit')} <ArrowRight size={13} /></Link></div>
    <header className="site-header">
      <div className="header-main page-width">
        <button className="icon-btn mobile-menu" aria-label={t('Open menu')} onClick={() => setMenuOpen(true)}><Menu /></button>
        <Link className="wordmark" to="/" aria-label="Shoe Point home">SHOE<span>POINT</span><i>.</i></Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          {['Men', 'Women', 'Shoes', 'Shoe care', 'Accessories', 'Sale'].map((item) => <NavLink key={item} to={`/category/${item.toLowerCase().replace(' ', '-')}`}>{t(item)}{item === 'Shoes' && <ChevronDown size={12} />}</NavLink>)}
        </nav>
        <div className="header-actions">
          <button className="icon-btn search-action" onClick={() => setSearchOpen(!searchOpen)} aria-label={t('Search')}><Search /></button>
          <button className="locale-btn" onClick={toggleLanguage} aria-label={language === 'en' ? t('Switch to Urdu') : t('Switch to English')}>{language === 'en' ? 'اردو' : 'English'}</button>
          <Link className="icon-btn wishlist-action" to="/category/women" aria-label={t('Wishlist')}><Heart /></Link>
          <Link className="icon-btn account-action" to="/admin" aria-label={t('Staff sign in')}>♙</Link>
          <Link className="icon-btn bag-action" to="/cart" aria-label={`${t('Shopping bag')}, ${cartCount} ${t('items')}`}><ShoppingBag />{cartCount > 0 && <b className="cart-count">{cartCount}</b>}</Link>
        </div>
      </div>
      {searchOpen && <div className="search-panel page-width"><Search size={18} /><input autoFocus aria-label={t('Search')} placeholder={t('Search shoes, accessories...')} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && matches[0]) window.location.href = `/product/${matches[0].slug}` }} /><button onClick={() => setSearchOpen(false)} aria-label={t('Close menu')}><X size={18} /></button>{query && <div className="search-results">{matches.map((p) => <Link key={p.id} to={`/product/${p.slug}`} onClick={() => setSearchOpen(false)}><img src={p.image} alt="" /><span>{productName(p, language, t)}</span><strong>{formatPKR(p.price, language)}</strong></Link>)}</div>}</div>}
    </header>
    <div className={`mobile-drawer-wrap ${menuOpen ? 'is-open' : ''}`} aria-hidden={!menuOpen}>
      <button className="drawer-backdrop" onClick={() => setMenuOpen(false)} aria-label={t('Close menu')} />
      <aside className="mobile-drawer"><div className="drawer-top"><span className="wordmark">SHOE<span>POINT</span><i>.</i></span><button className="icon-btn" onClick={() => setMenuOpen(false)} aria-label={t('Close menu')}><X /></button></div><p className="eyebrow">{t('DISCOVER')}</p>{['Men', 'Women', 'Shoes', 'Shoe care', 'Accessories', 'Sale', 'Track order'].map((item) => <Link key={item} to={item === 'Track order' ? '/track' : `/category/${item.toLowerCase().replace(' ', '-')}`} onClick={() => setMenuOpen(false)}>{t(item)}<ArrowRight size={17} /></Link>)}<p className="drawer-address">{store.settings.address}</p></aside>
    </div>
    <nav className="mobile-tabs" aria-label={t('Quick navigation')}><Link to="/"><span>⌂</span>{t('Home')}</Link><Link to="/category/shoes"><span>◫</span>{t('Shop')}</Link><button onClick={() => setSearchOpen(!searchOpen)}><Search />{t('Search')}</button><Link to="/cart"><ShoppingBag />{t('Bag')}</Link><Link to="/track"><span>♙</span>{t('Account')}</Link></nav>
  </>
}

function Footer() {
  const store = useStore()
  const { t } = useLanguage()
  return <footer className="site-footer"><div className="page-width footer-grid">
    <div className="footer-brand"><Link className="wordmark footer-mark" to="/">SHOE<span>POINT</span><i>.</i></Link><p>{t('Walk your own way.')}<br />{t('Thoughtful footwear, made for every day.')}</p><div className="social-links">{store.settings.socials.instagram && <a href={store.settings.socials.instagram} aria-label="Instagram">ig</a>}{store.settings.socials.facebook && <a href={store.settings.socials.facebook} aria-label="Facebook">fb</a>}{store.settings.whatsapp && <a href={`https://wa.me/${store.settings.whatsapp}`} aria-label="WhatsApp">wa</a>}</div></div>
    <div><h3>{t('Explore')}</h3>{['Men', 'Women', 'Shoes', 'Shoe care', 'Accessories', 'Sale'].map((label) => <Link key={label} to={`/category/${label.toLowerCase().replace(' ', '-')}`}>{t(label)}</Link>)}</div>
    <div><h3>{t('Customer care')}</h3><Link to="/track">{t('Track your order')}</Link><a href="#delivery">{t('Delivery information')}</a><a href="#exchange">{t('Exchange policy')}</a><a href="#faq">{t('Frequently asked questions')}</a><a href={`https://wa.me/${store.settings.whatsapp}`}>{t('Contact us')}</a></div>
    <div className="footer-contact"><h3>{t('Visit Shoe Point')}</h3><p>{t(store.settings.address)}</p><p>{t(store.settings.hours)}</p><p>{store.settings.phone}</p><a className="visit-link" href={store.settings.mapUrl} target="_blank" rel="noreferrer">{t('Get directions')} <ArrowUpRight size={15} /></a><p className="payment-note">{t('Cash on delivery · Easypaisa · JazzCash')}</p></div>
    </div><div className="footer-bottom page-width"><span>© {currentYear} Shoe Point · Jhelum, Pakistan</span><div><a href="#privacy">{t('Privacy')}</a><a href="#terms">{t('Terms')}</a><Link to="/admin">{t('Staff sign in')}</Link></div></div></footer>
}

function Shell({ children, cartCount }: { children: React.ReactNode; cartCount: number }) { return <><Header cartCount={cartCount} />{children}<Footer /></> }

function ProductCard({ product, onAdd }: { product: Product; onAdd: (product: Product) => void }) {
  const { language, t } = useLanguage()
  return <article className="product-card"><Link className="product-image" to={`/product/${product.slug}`}><img loading="lazy" src={product.image} alt={product.alt} width="640" height="780" />{product.badge && <span className="product-badge">{product.badge}</span>}<button className="quick-add" onClick={(e) => { e.preventDefault(); onAdd(product) }} aria-label={`${t('Add')} ${productName(product, language, t)} ${t('to bag')}`}><Plus size={18} /></button></Link><div className="product-meta"><Link to={`/product/${product.slug}`}><h3>{productName(product, language, t)}</h3></Link><span className="product-kind">{t(product.category)}</span><div className="product-prices"><strong>{formatPKR(product.price, language)}</strong>{product.compareAt && <del>{formatPKR(product.compareAt, language)}</del>}</div></div></article>
}

function ProductRail({ title, kicker, items, onAdd }: { title: string; kicker: string; items: Product[]; onAdd: (product: Product) => void }) {
  const { t } = useLanguage()
  return <section className="product-section page-width"><div className="section-heading"><div><p className="eyebrow">{t(kicker)}</p><h2>{t(title)}</h2></div><Link className="text-link" to="/category/shoes">{t('View all')} <ArrowRight size={15} /></Link></div><div className="product-rail">{items.map((p) => <ProductCard key={p.id} product={p} onAdd={onAdd} />)}</div></section>
}

function HomePage({ onAdd }: { onAdd: (p: Product) => void }) {
  const store = useStore()
  const { t } = useLanguage()
  const [slide, setSlide] = useState(0)
  const heroSlides = [
    { title: 'A better step\\nstarts here.', desc: 'Everyday essentials. Considered details. Made to move with you.', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1900&q=85', label: 'THE EVERYDAY EDIT', cta: 'Discover the collection', link: '/category/shoes' },
    { title: 'Made for\\nyour own way.', desc: 'New-season silhouettes, ready for wherever you’re headed.', image: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd?auto=format&fit=crop&w=1900&q=85', label: 'NEW ARRIVALS', cta: 'Shop new arrivals', link: '/category/women' },
  ]
  const current = heroSlides[slide]
  return <main>
    <section className="hero" style={{ backgroundImage: `linear-gradient(90deg, rgba(10,10,10,.74) 0%, rgba(10,10,10,.28) 54%, transparent 100%), url("${current.image}")` }} aria-label={t('Featured collection')}>
      <div className="hero-content page-width"><span className="hero-kicker"><i />{t(current.label)}</span><h1>{t(current.title).split('\\n').map((line) => <span key={line}>{line}</span>)}</h1><p>{t(current.desc)}</p><Link className="button button-yellow" to={current.link}>{t(current.cta)}<ArrowRight size={17} /></Link></div>
      <div className="hero-controls"><button onClick={() => setSlide((slide + 1) % heroSlides.length)} aria-label={t('Previous slide')}><ChevronLeft /></button><div>{heroSlides.map((s, i) => <button key={s.label} className={slide === i ? 'active' : ''} onClick={() => setSlide(i)} aria-label={`${t('Go to slide')} ${i + 1}`} />)}</div><button onClick={() => setSlide((slide + 1) % heroSlides.length)} aria-label={t('Next slide')}><ChevronRight /></button></div>
      <span className="hero-index">0{slide + 1} <i /> 0{heroSlides.length}</span>
    </section>
    <div className="sale-strip"><span>{t('THE MID-SEASON EDIT')}</span><strong>{t('Good things, for a little less.')}</strong><Link to="/category/sale">{t('Explore the sale')} <ArrowRight size={14} /></Link></div>
    <section className="category-section page-width"><div className="section-heading"><div><p className="eyebrow">{t('FIND YOUR FIT')}</p><h2>{t('Shop by category')}</h2></div><p className="heading-note">{t('A little something for')}<br />{t('every kind of day.')}</p></div><div className="category-grid">{categories.map((category, i) => <Link className={`category-tile category-${i}`} to={`/category/${category.slug}`} key={category.slug}><img loading="lazy" src={category.image} alt="" width="620" height="620" /><span className="tile-label"><span>{t(category.name)}</span><ArrowUpRight size={17} /></span></Link>)}</div><div className="category-chips">{['Loafers', 'Sneakers', 'Chelsea boots', 'Boots', 'Peshawari chappal', 'Sliders'].map((x) => <Link key={x} to={`/category/${x.toLowerCase().replaceAll(' ', '-')}`}>{t(x)}<ArrowUpRight size={13} /></Link>)}</div></section>
    <ProductRail title="Pieces to wear on repeat." kicker="THE GOOD STUFF" items={store.products.filter((p) => p.status !== 'archived' && p.status !== 'draft').slice(0, 4)} onAdd={onAdd} />
    <section className="editorial page-width"><img loading="lazy" src="https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=1500&q=85" alt="Classic leather sneakers" /><div className="editorial-copy"><p className="eyebrow">{t('A LITTLE MORE YOU')}</p><h2>{t('Good shoes.')}<br />{t('Good days.')}</h2><p>{t('Comfort you can count on, with just enough character to make them yours.')}</p><Link className="text-link" to="/category/shoes">{t('Find your next pair')} <ArrowRight size={15} /></Link><span className="editorial-number">01 — 03</span></div></section>
    <ProductRail title="A good find, for less." kicker="THE SALE EDIT" items={store.products.filter((p) => p.compareAt).slice(0, 4)} onAdd={onAdd} />
    <section className="trust-strip page-width"><div><Truck /><span><b>{t('Delivered with care')}</b><small>{t('Across Pakistan')}</small></span></div><div><Check /><span><b>{t('Made to feel right')}</b><small>{t('Easy size exchanges')}</small></span></div><div><Heart /><span><b>{t('Here when you need us')}</b><small>{t('Real people, real support')}</small></span></div><div><ShoppingBag /><span><b>{t('Pay your way')}</b><small>{t('COD & digital payments')}</small></span></div></section>
    <section className="visit-section"><div className="visit-copy"><p className="eyebrow">{t('COME SAY HELLO')}</p><h2>{t('A good find,')}<br />{t('right around')}<br />{t('the corner.')}</h2><p>{t(store.settings.address)}</p><p>{t(store.settings.hours)}</p><a className="button button-black" href={store.settings.mapUrl} target="_blank" rel="noreferrer">{t('Visit our store')} <ArrowUpRight size={16} /></a></div><iframe title={t('Shoe Point location on Google Maps')} loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={store.settings.mapEmbed} /></section>
  </main>
}

function CategoryPage({ onAdd }: { onAdd: (p: Product) => void }) {
  const store = useStore()
  const { t } = useLanguage()
  const { slug = 'shoes' } = useParams()
  const [sort, setSort] = useState('featured')
  const [inStockOnly, setInStockOnly] = useState(false)
  const normalized = slug.replaceAll('-', ' ').toLowerCase()
  const matching = store.products.filter((p) => p.status !== 'archived' && p.status !== 'draft').filter((p) => normalized === 'sale' ? Boolean(p.compareAt) : normalized === 'shoes' ? p.type === 'Shoes' : `${p.category} ${p.department} ${p.type}`.toLowerCase().includes(normalized) || p.slug.includes(slug))
  const sorted = [...(matching.length ? matching : store.products.filter((p) => p.status === 'published'))].filter((p) => !inStockOnly || p.stock > 0).sort((a, b) => sort === 'price-low' ? a.price - b.price : sort === 'price-high' ? b.price - a.price : sort === 'newest' ? b.id.localeCompare(a.id) : 0)
  const categoryTitle = t(normalized.replace(/\b\w/g, (c) => c.toUpperCase()))
  return <main className="page-width listing-page"><div className="breadcrumbs"><Link to="/">{t('Home')}</Link><span>/</span><span>{categoryTitle}</span></div><div className="listing-title"><div><p className="eyebrow">{t('THE SHOE POINT COLLECTION')}</p><h1>{categoryTitle}</h1><p>{t('Considered pieces, made for everyday living.')}</p></div><span className="result-count">{sorted.length} {t('pieces')}</span></div><div className="listing-toolbar"><button className={`filter-toggle ${inStockOnly ? 'selected' : ''}`} onClick={() => setInStockOnly(!inStockOnly)}><SlidersHorizontal size={16} />{t(inStockOnly ? 'In stock only' : 'Filter & sort')}</button><label>{t('Sort by')} <select value={sort} onChange={(e) => setSort(e.target.value)}><option value="featured">{t('Featured')}</option><option value="newest">{t('Newest')}</option><option value="price-low">{t('Price: low to high')}</option><option value="price-high">{t('Price: high to low')}</option></select></label></div><div className="listing-grid">{sorted.map((p) => <ProductCard key={p.id} product={p} onAdd={onAdd} />)}</div></main>
}

function ProductPage({ onAdd }: { onAdd: (p: Product, size?: string) => void }) {
  const store = useStore()
  const { language, t } = useLanguage()
  const { slug } = useParams()
  const product = store.products.find((p) => p.slug === slug) ?? store.products[0] ?? products[0]
  const [size, setSize] = useState(product.sizes[0] ?? 'One size')
  const [activeImage, setActiveImage] = useState(product.image)
  const [qty, setQty] = useState(1)
  const [showVideo, setShowVideo] = useState(false)
  const navigate = useNavigate()
  const displayName = productName(product, language, t)
  return <main className="page-width product-page"><div className="breadcrumbs"><Link to="/">{t('Home')}</Link><span>/</span><Link to="/category/shoes">{t('Shoes')}</Link><span>/</span><span>{displayName}</span></div><div className="product-layout"><div className="gallery"><div className="gallery-main">{showVideo ? <div className="video-placeholder"><button onClick={() => setShowVideo(false)} aria-label={t('Close menu')}><X /></button><img src={activeImage} alt={product.alt} /><span>{t('Product video placeholder')}</span></div> : <img src={activeImage} alt={product.alt} width="900" height="1100" />}{product.badge && <span className="product-badge">{product.badge}</span>}</div><div className="gallery-thumbs"><button className={activeImage === product.image ? 'active' : ''} onClick={() => { setShowVideo(false); setActiveImage(product.image) }}><img src={product.image} alt={`${t('Product view')} 1`} /></button><button onClick={() => { setShowVideo(false); setActiveImage(product.image2) }}><img src={product.image2} alt={`${t('Product view')} 2`} /></button><button className="video-thumb" onClick={() => setShowVideo(true)} aria-label={t('Watch product video')}><img src={product.image2} alt="" /><span>▶</span></button></div></div><div className="product-details"><p className="eyebrow">{t(product.department)} / {t(product.category)}</p><h1>{displayName}</h1><div className="rating"><span>★★★★★</span><a href="#reviews">{t('Reviews coming soon')}</a></div><p className="sku">STYLE NO. {product.sku}</p><div className="detail-price">{formatPKR(product.price, language)}{product.compareAt && <><del>{formatPKR(product.compareAt, language)}</del><span>{t('Save')} {Math.round((1 - product.price / product.compareAt) * 100)}%</span></>}</div><p className="detail-description">{productDescription(product, language, t)}</p><div className="detail-colour"><span>{t('Colour')}</span><b><i style={{ background: product.swatch }} />{t(product.colour)}</b></div><div className="size-title"><span>{t('Choose size')}</span><button>{t('Size guide')} <ArrowUpRight size={13} /></button></div><div className="size-grid">{product.sizes.map((s) => <button key={s} onClick={() => setSize(s)} className={size === s ? 'chosen' : ''} disabled={product.stock === 0}>{s}</button>)}</div><p className="stock-status">{product.stock > 5 ? t('In stock — ready to ship') : `${t('Only')} ${product.stock} ${t('left')}`}</p><div className="purchase-row"><div className="quantity"><button aria-label={t('Decrease quantity')} onClick={() => setQty(Math.max(1, qty - 1))}><Minus size={14} /></button><span>{qty}</span><button aria-label={t('Increase quantity')} onClick={() => setQty(Math.min(product.stock, qty + 1))}><Plus size={14} /></button></div><button className="button button-black add-button" disabled={product.stock < 1} onClick={() => { for (let i = 0; i < qty; i++) onAdd(product, size) }}>{t('Add to bag')} — {formatPKR(product.price * qty, language)}</button><button className="wishlist-btn" aria-label={t('Add to wishlist')}><Heart /></button></div><button className="buy-now" onClick={() => { onAdd(product, size); navigate('/checkout') }}>{t('Buy it now')} <ArrowRight size={15} /></button><div className="delivery-note"><Truck size={18} /><span><b>{t('Complimentary delivery over Rs. 5,000')}</b><small>{t('Usually delivered in 3–5 business days.')}</small></span></div><div className="accordions"><details open><summary>{t('About this piece')} <ChevronDown size={16} /></summary><p>{productDescription(product, language, t)} {t('Designed for comfortable, everyday wear. Please refer to the product details for materials and care.')}</p></details><details><summary>{t('Specifications')} <ChevronDown size={16} /></summary><p>{t('Material:')} {t(product.material)}<br />{t('Colour:')} {t(product.colour)}<br />{t('SKU:')} {product.sku}</p></details><details><summary>{t('Delivery & exchange')} <ChevronDown size={16} /></summary><p>{t('Delivery across Pakistan. Contact us within 7 days for exchange assistance.')}</p></details><details id="reviews"><summary>{t('Reviews & FAQs')} <ChevronDown size={16} /></summary><p>{t('No published reviews yet. We only display verified, customer-submitted reviews.')}</p></details></div><a className="whatsapp-link" href={`https://wa.me/${store.settings.whatsapp}?text=${encodeURIComponent(language === 'ur' ? `السلام علیکم، ${displayName} کے بارے میں سوال ہے۔` : `Hello, I have a question about ${product.name}`)}`} target="_blank" rel="noreferrer">{t('Ask us about this piece on WhatsApp ↗')}</a></div></div><ProductRail title="You might like these." kicker="GOOD COMPANY" items={store.products.filter((p) => p.id !== product.id).slice(0, 4)} onAdd={onAdd} /></main>
}

function CartPage({ cart, onChange }: { cart: CartLine[]; onChange: (lines: CartLine[]) => void }) {
  const products = useStore().products
  const settings = useStore().settings
  const { language, t: translate } = useLanguage()
  const t = (text: string) => {
    const product = products.find((item) => item.name === text)
    return product ? productName(product, language, translate) : translate(text)
  }
  const lines = cart.map((line) => ({ ...line, product: products.find((p) => p.id === line.productId) })).filter((line): line is CartLine & { product: Product } => Boolean(line.product))
  const total = lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0)
  return <main className="page-width cart-page"><div className="breadcrumbs"><Link to="/">{t('Home')}</Link><span>/</span><span>{t('Your bag')}</span></div><div className="section-heading"><div><p className="eyebrow">{t('A GOOD CHOICE')}</p><h1>{t('Your bag')}<span className="cart-title-count"> ({lines.length})</span></h1></div><Link className="text-link" to="/category/shoes">{t('Continue shopping')} <ArrowRight size={15} /></Link></div>{lines.length === 0 ? <div className="empty-state"><ShoppingBag size={36} /><h2>{t('Your bag is taking a breather.')}</h2><p>{t('There’s nothing in here just yet. Let’s find something you’ll love.')}</p><Link className="button button-black" to="/category/shoes">{t('Explore the collection')}</Link></div> : <div className="cart-layout"><div className="cart-lines">{lines.map((line) => <article className="cart-line" key={`${line.product.id}-${line.size}`}><Link to={`/product/${line.product.slug}`}><img src={line.product.image} alt={line.product.alt} /></Link><div className="cart-line-info"><Link to={`/product/${line.product.slug}`}><h3>{t(line.product.name)}</h3></Link><p>{t('Size:')} {line.size} · {t(line.product.colour)}</p><strong>{formatPKR(line.product.price)}</strong><div className="quantity"><button onClick={() => onChange(cart.filter((c) => c !== line))} aria-label={t('Remove item')}><Minus size={14} /></button><span>{line.quantity}</span><button onClick={() => onChange(cart.map((c) => c === line ? { ...c, quantity: c.quantity + 1 } : c))} aria-label={t('Add one')}><Plus size={14} /></button></div></div><button className="remove-line" aria-label={`${t('Remove')} ${t(line.product.name)}`} onClick={() => onChange(cart.filter((c) => c !== line))}><X size={17} /></button></article>)}</div><aside className="order-summary"><p className="eyebrow">{t('THE TOTALS')}</p><div><span>{t('Subtotal')}</span><strong>{formatPKR(total)}</strong></div><div><span>{t('Delivery')}</span><span>{total >= settings.freeDeliveryThreshold ? t('Complimentary') : formatPKR(settings.deliveryFee)}</span></div><small>{total < settings.freeDeliveryThreshold ? `${t('Add')} ${formatPKR(settings.freeDeliveryThreshold - total)} ${t('for complimentary delivery.')}` : t('You’ve unlocked complimentary delivery.')}</small><div className="summary-total"><b>{t('Total')}</b><strong>{formatPKR(total + (total >= settings.freeDeliveryThreshold ? 0 : settings.deliveryFee))}</strong></div><Link className="button button-black checkout-button" to="/checkout">{t('Continue to checkout')} <ArrowRight size={16} /></Link><p className="secure-note">{t('Secure checkout · Cash on delivery available')}</p></aside></div>}</main>
}

function CheckoutPage({ cart, clearCart }: { cart: CartLine[]; clearCart: () => void }) {
  const products = useStore().products
  const settings = useStore().settings
  const { language, t: translate } = useLanguage()
  const t = (text: string) => {
    const product = products.find((item) => item.name === text)
    return product ? productName(product, language, translate) : translate(text)
  }
  const [submitted, setSubmitted] = useState(false)
  const [orderId, setOrderId] = useState('')
  const [payment, setPayment] = useState('cod')
  const [error, setError] = useState('')
  const requestKey = useRef(crypto.randomUUID())
  const total = cart.reduce((sum, line) => sum + (products.find((p) => p.id === line.productId)?.price ?? 0) * line.quantity, 0)
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    const payload = { customerName: form.get('name'), phone: form.get('phone'), email: form.get('email'), address: form.get('address'), city: form.get('city'), province: form.get('province'), notes: form.get('notes'), paymentMethod: payment, paymentReference: form.get('reference') || undefined, items: cart.map((line) => ({ productId: line.productId, size: line.size, quantity: line.quantity })) }
    try {
      const csrf = await fetch('/api/csrf-token').then((r) => r.json()) as { token: string }
      const response = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': requestKey.current, 'X-CSRF-Token': csrf.token }, body: JSON.stringify(payload) })
      if (!response.ok) throw new Error('We could not place that order. Please check your details and try again.')
      const data = await response.json() as { orderNumber: string }
      setOrderId(data.orderNumber)
      setSubmitted(true)
      clearCart()
    } catch (e) { setError(t(e instanceof Error ? e.message : 'Something went wrong.')) }
  }
  if (submitted) return <main className="page-width confirmation"><div className="confirmation-icon"><Check /></div><p className="eyebrow">{t('IT’S OFFICIAL')}</p><h1>{t('Thank you for choosing us.')}</h1><p>{t('Your order')} <strong>{orderId}</strong> {t('is in. We’ll be in touch as it makes its way to you.')}</p><Link className="button button-black" to={`/track?order=${orderId}`}>{t('Track your order')} <ArrowRight size={16} /></Link></main>
  if (cart.length === 0) return <main className="page-width empty-state checkout-empty"><h1>{t('Your bag is empty.')}</h1><Link to="/category/shoes" className="button button-black">{t('Find something you love')}</Link></main>
  return <main className="page-width checkout-page"><div className="breadcrumbs"><Link to="/">{t('Home')}</Link><span>/</span><Link to="/cart">{t('Your bag')}</Link><span>/</span><span>{t('Checkout')}</span></div><p className="eyebrow">{t('ALMOST YOURS')}</p><h1>{t('Checkout')}</h1><div className="checkout-layout"><form className="checkout-form" onSubmit={(e) => void submit(e)}><section><h2>{t('Where should we send it?')}</h2><div className="form-grid"><label>{t('Full name')}<input name="name" required autoComplete="name" /></label><label>{t('Mobile number')}<input name="phone" required pattern="(?:\+92|0)3[0-9]{9}" placeholder="03XXXXXXXXX" autoComplete="tel" /></label><label>{t('Email address')} <span>{t('(optional)')}</span><input name="email" type="email" autoComplete="email" /></label><label>{t('City')}<input name="city" required autoComplete="address-level2" /></label><label className="full-field">{t('Street address')}<input name="address" required autoComplete="street-address" /></label><label>{t('Province')}<input name="province" required autoComplete="address-level1" /></label><label className="full-field">{t('Delivery notes')} <span>{t('(optional)')}</span><textarea name="notes" rows={3} /></label></div></section><section><h2>{t('How would you like to pay?')}</h2><label className={`payment-option ${payment === 'cod' ? 'selected' : ''}`}><input type="radio" name="payment" value="cod" checked={payment === 'cod'} onChange={() => setPayment('cod')} /><span><b>{t('Cash on delivery')}</b><small>{t('Pay when your order arrives')}</small></span><strong>COD</strong></label><label className={`payment-option ${payment === 'advance' ? 'selected' : ''}`}><input type="radio" name="payment" value="advance" checked={payment === 'advance'} onChange={() => setPayment('advance')} /><span><b>{t('Advance booking')}</b><small>{t('Pay via Easypaisa or JazzCash')}</small></span><strong>{formatPKR(settings.advanceAmount)}</strong></label>{payment === 'advance' && <label className="full-field reference-field">{t('Transaction reference')}<input name="reference" placeholder={t('Enter your payment reference')} required /><small>{t('Demo placeholder: add your verified account details in Settings before accepting payments.')}</small></label>}</section>{error && <p className="form-error" role="alert">{error}</p>}<button className="button button-black place-order" type="submit">{t('Place order')} <ArrowRight size={16} /></button></form><aside className="order-summary checkout-summary"><p className="eyebrow">{t('YOUR ORDER')}</p>{cart.map((line, i) => { const p = products.find((x) => x.id === line.productId); return p ? <div className="checkout-item" key={`${line.productId}-${line.size}-${i}`}><img src={p.image} alt="" /><span>{t(p.name)}<small>{t('Size')} {line.size} × {line.quantity}</small></span><strong>{formatPKR(p.price * line.quantity)}</strong></div> : null })}<div className="summary-total"><b>{t('Total')}</b><strong>{formatPKR(total + (total >= settings.freeDeliveryThreshold ? 0 : settings.deliveryFee))}</strong></div></aside></div></main>
}

function TrackPage() {
  const { t } = useLanguage()
  const [result, setResult] = useState('')
  async function track(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    try {
      const csrf = await fetch('/api/csrf-token').then((r) => r.json()) as { token: string }
      const response = await fetch('/api/orders/track', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf.token }, body: JSON.stringify({ orderNumber: form.get('orderNumber'), phone: form.get('phone') }) })
      const data = await response.json() as { status?: string; createdAt?: string; error?: string }
      setResult(response.ok ? `${t('Order status')}: ${t(data.status ?? '')}. ${t('Placed')} ${data.createdAt}.` : t(data.error ?? 'We could not find that order.'))
    } catch { setResult(t('We could not check that order just now. Please try again.')) }
  }
  return <main className="page-width track-page"><p className="eyebrow">{t('HERE’S WHERE IT’S AT')}</p><h1>{t('Track your order.')}</h1><p>{t('Enter your order number and the phone number you used at checkout.')}</p><form onSubmit={(e) => void track(e)}><label>{t('Order number')}<input name="orderNumber" required placeholder="SP-ABC12345" pattern="SP-[A-Fa-f0-9]{8}" /></label><label>{t('Mobile number')}<input name="phone" required placeholder="03XXXXXXXXX" pattern="(?:\+92|0)3[0-9]{9}" /></label><button className="button button-black">{t('Find my order')} <ArrowRight size={15} /></button></form>{result && <p className="track-result" role="status">{result}</p>}</main>
}

function AdminPage() {
  const store = useStore()
  const [period, setPeriod] = useState('7 days')
  const [signedIn, setSignedIn] = useState(false)
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [report, setReport] = useState<{ revenue: number; orders: number; expenses: number; grossProfit: number; netProfit: number; margin: number } | null>(null)
  useEffect(() => { if (signedIn) void fetch('/api/admin/reports/summary').then((r) => r.ok ? r.json() as Promise<typeof report> : null).then((data) => setReport(data)).catch(() => undefined) }, [signedIn])
  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setMessage('')
    try {
      const csrfResponse = await fetch('/api/admin/csrf-token')
      if (!csrfResponse.ok) throw new Error('Could not start sign-in. Make sure the API server is running.')
      const csrf = await csrfResponse.json() as { token: string }
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf.token },
        body: JSON.stringify({ password }),
      })
      if (response.ok) {
        setSignedIn(true)
        return
      }
      const data = await response.json() as { error?: string }
      setMessage(data.error ?? 'Sign-in failed. Please try again.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not sign in. Make sure the API server is running.')
    }
  }
  if (signedIn) return <AdminWorkspace onSignOut={() => { setSignedIn(false); setPassword('') }} onProductsChanged={store.refreshProducts} />
  function exportReport() { const data = [['Metric', 'Value'], ['Revenue (PKR)', report?.revenue ?? 0], ['Orders', report?.orders ?? 0], ['Gross profit (PKR)', report?.grossProfit ?? 0], ['Expenses (PKR)', report?.expenses ?? 0], ['Net profit (PKR)', report?.netProfit ?? 0], ['Margin (%)', report?.margin ?? 0]].map((row) => row.join(',')).join('\\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'text/csv' })); a.download = 'shoe-point-report.csv'; a.click(); URL.revokeObjectURL(a.href) }
  if (!signedIn) return <main className="admin-login"><Link className="wordmark" to="/">SHOE<span>POINT</span><i>.</i></Link><p className="eyebrow">STAFF ACCESS</p><h1>Good to have<br />you back.</h1><form onSubmit={(e) => void login(e)}><label>Owner password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label><button className="button button-black">Sign in <ArrowRight size={16} /></button>{message && <small role="alert">{message}</small>}<p>First time? Set <code>ADMIN_PASSWORD</code> in your local environment.</p></form></main>
  return <main className="admin-page"><aside className="admin-sidebar"><Link className="wordmark" to="/">SHOE<span>POINT</span><i>.</i></Link><p className="eyebrow">YOUR STORE</p>{['Overview', 'Orders', 'Catalog', 'Inventory', 'Reports', 'Settings'].map((item, i) => <a key={item} className={i === 0 ? 'current' : ''} href={`#${item.toLowerCase()}`}><span>{['◫', '▤', '◇', '▦', '↗', '⚙'][i]}</span>{item}</a>)}<Link to="/">← Back to shop</Link></aside><section className="admin-content"><div className="admin-top"><div><p className="eyebrow">MONDAY, DECEMBER 2</p><h1>Your store, at a glance.</h1></div><label>Showing <select value={period} onChange={(e) => setPeriod(e.target.value)}><option>7 days</option><option>30 days</option><option>Today</option></select></label></div><div className="admin-notice"><span>Welcome to your new dashboard.</span><p>Your live sales and profit reports will appear here as real orders are placed. Demo products are clearly marked.</p></div><div className="stat-grid">{[['Revenue', report ? formatPKR(report.revenue) : '—', 'Across your online store'], ['Orders', report?.orders ?? '—', 'Orders in this period'], ['Net profit', report ? formatPKR(report.netProfit) : '—', 'After recorded expenses'], ['Profit margin', report ? `${report.margin}%` : '—', 'Revenue less costs']].map(([label, value, note]) => <article key={label}><span>{label}</span><strong>{value}</strong><small>{note}</small></article>)}</div><div className="report-card"><div className="section-heading"><div><p className="eyebrow">A CLEARER PICTURE</p><h2>Sales &amp; profit</h2></div><button className="button button-outline" onClick={exportReport}>Export CSV <ArrowDown size={15} /></button></div><div className="chart-placeholder"><div className="chart-lines"><span>Rs. 50k</span><span>Rs. 25k</span><span>Rs. 0</span></div><div className="chart-empty"><span>Sales data will show here<br />when your first order arrives.</span></div></div><div className="report-breakdown">{[['Revenue', report ? formatPKR(report.revenue) : '—'], ['Cost of goods', '—'], ['Delivery & discounts', '—'], ['Expenses', report ? formatPKR(report.expenses) : '—'], ['Net profit', report ? formatPKR(report.netProfit) : '—']].map(([label, val]) => <div key={label}><span>{label}</span><b>{val}</b></div>)}</div></div><div className="admin-bottom-grid"><article><div className="section-heading"><div><p className="eyebrow">NEEDS YOUR ATTENTION</p><h2>Recent orders</h2></div><a href="#orders">View all <ArrowRight size={14} /></a></div><p className="empty-admin">Your orders will appear here. No demo orders or customer data have been added.</p></article><article><div className="section-heading"><div><p className="eyebrow">KEEP AN EYE ON IT</p><h2>Inventory</h2></div><a href="#inventory">View stock <ArrowRight size={14} /></a></div><div className="low-stock-list">{products.slice(0, 3).map((p) => <div key={p.id}><img src={p.image} alt="" /><span>{p.name}<small>{p.stock} in stock · {p.sku}</small></span><i className={p.stock < 8 ? 'low' : ''} /></div>)}</div></article></div></section></main>
}

function AppRoutes() {
  const [cart, setCart] = useState<CartLine[]>(getCart)
  const [storeProducts, setStoreProducts] = useState<Product[]>(products)
  const refreshProducts = useCallback(async () => {
    try {
      const response = await fetch('/api/products')
      if (response.ok) {
        const data = await response.json() as Product[]
        setStoreProducts(data)
      }
    } catch { /* Keep the typed demo catalog available when the API is offline. */ }
  }, [])
  useEffect(() => { void refreshProducts() }, [refreshProducts])
  const cartCount = cart.reduce((sum, line) => sum + line.quantity, 0)
  useEffect(() => { localStorage.setItem('shoe-point-cart', JSON.stringify(cart)) }, [cart])
  const addToCart = (product: Product, size = product.sizes[0] ?? 'One size') => setCart((old) => { const current = old.find((line) => line.productId === product.id && line.size === size); return current ? old.map((line) => line === current ? { ...line, quantity: line.quantity + 1 } : line) : [...old, { productId: product.id, quantity: 1, size }] })
  const setCartLines = (lines: CartLine[]) => setCart(lines)
  const page = useMemo(() => ({ cartCount }), [cartCount])
  return <StoreContext.Provider value={{ products: storeProducts, settings, refreshProducts }}><Routes><Route path="/" element={<Shell cartCount={page.cartCount}><HomePage onAdd={addToCart} /></Shell>} /><Route path="/category/:slug" element={<Shell cartCount={page.cartCount}><CategoryPage onAdd={addToCart} /></Shell>} /><Route path="/product/:slug" element={<Shell cartCount={page.cartCount}><ProductPage onAdd={addToCart} /></Shell>} /><Route path="/cart" element={<Shell cartCount={page.cartCount}><CartPage cart={cart} onChange={setCartLines} /></Shell>} /><Route path="/checkout" element={<Shell cartCount={page.cartCount}><CheckoutPage cart={cart} clearCart={() => setCart([])} /></Shell>} /><Route path="/track" element={<Shell cartCount={page.cartCount}><TrackPage /></Shell>} /><Route path="/admin/*" element={<AdminPage />} /><Route path="*" element={<Shell cartCount={page.cartCount}><main className="empty-state page-width"><p className="eyebrow">404 — NOT FOUND</p><h1>We took a wrong turn.</h1><Link className="button button-black" to="/">Back to the good stuff</Link></main></Shell>} /></Routes></StoreContext.Provider>
}

export default function App() { return <LanguageProvider><BrowserRouter><AppRoutes /></BrowserRouter></LanguageProvider> }
