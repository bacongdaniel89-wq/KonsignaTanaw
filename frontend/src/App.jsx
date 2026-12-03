
import { useEffect, useState } from 'react'
import { api } from './api.js'

const isStaging = window.location.hostname.includes('-dev.')

const today = new Date().toISOString().slice(0, 10)
const currentMonth = today.slice(0, 7)

const money = (value) =>
  `₱${Number(value || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`

function App() {
  const [user, setUser] = useState(null)
  const [activeTab, setActiveTab] = useState('overview')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [consignors, setConsignors] = useState([])
  const [items, setItems] = useState([])
  const [sales, setSales] = useState([])
  const [payouts, setPayouts] = useState([])

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  })

  const [consignorForm, setConsignorForm] = useState({
    full_name: '',
    email: '',
    password: '',
    contact_number: '',
    commission_rate: 10,
  })

  const [itemForm, setItemForm] = useState({
    consignor_id: '',
    item_name: '',
    description: '',
    category: '',
    price: '',
    date_received: today,
  })

  const [editingItem, setEditingItem] = useState(null)
  const [editItemForm, setEditItemForm] = useState({
    item_name: '',
    description: '',
    category: '',
    price: '',
    date_received: '',
  })

  const [saleForm, setSaleForm] = useState({
    item_id: '',
    selling_price: '',
    sale_date: today,
  })

  const [payoutForm, setPayoutForm] = useState({
    consignor_id: '',
    payout_month: currentMonth,
  })

  const isStaff = user?.role === 'shop_staff'

  async function loadData(currentUser = user) {
    if (!currentUser) return

    setLoading(true)
    setError('')

    try {
      const results = await Promise.all([
        currentUser.role === 'shop_staff'
          ? api.get('consignors.php')
          : Promise.resolve({ data: [] }),
        api.get('consigned_items.php'),
        api.get('sales.php'),
        api.get('payouts.php'),
      ])

      setConsignors(results[0]?.data || [])
      setItems(results[1]?.data || [])
      setSales(Array.isArray(results[2]) ? results[2] : [])
      setPayouts(Array.isArray(results[3]) ? results[3] : [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user) loadData(user)
  }, [user])

  function showMessage(message) {
    setNotice(message)
    setError('')
  }

  function showError(message) {
    setError(message)
    setNotice('')
  }

  async function handleLogin(e) {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const result = await api.post('login.php', { email, password })
      setUser(result.user)
      setActiveTab('overview')
      setPassword('')
      setNotice(`Welcome, ${result.user.full_name}!`)
    } catch (e) {
      showError(e.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault()

    try {
      await api.post('change_password.php', passwordForm)

      setPasswordForm({
        current_password: '',
        new_password: '',
        confirm_password: '',
      })

      showMessage('Password changed successfully!')
    } catch (e) {
      showError(e.message)
    }
  }

  async function handleLogout() {
    try {
      await api.post('logout.php', {})
      setUser(null)
      setConsignors([])
      setItems([])
      setSales([])
      setPayouts([])
      setActiveTab('overview')
      setNotice('')
      setError('')
    } catch (e) {
      showError(e.message)
    }
  }

  async function handleCreateConsignor(e) {
    e.preventDefault()

    try {
      await api.post('consignors.php', {
        ...consignorForm,
        commission_rate: Number(consignorForm.commission_rate),
      })

      setConsignorForm({
        full_name: '',
        email: '',
        password: '',
        contact_number: '',
        commission_rate: 10,
      })

      showMessage('Consignor created successfully.')
      await loadData()
    } catch (e) {
      showError(e.message)
    }
  }

  async function handleEditConsignor(consignor) {
    const full_name = window.prompt('Consignor full name:', consignor.full_name)
    if (full_name === null) return

    const email = window.prompt('Email address:', consignor.email)
    if (email === null) return

    const contact_number = window.prompt(
      'Contact number:',
      consignor.contact_number || ''
    )
    if (contact_number === null) return

    const commission_rate = window.prompt(
      'Commission rate (%):',
      consignor.commission_rate
    )
    if (commission_rate === null) return

    try {
      await api.put('consignors.php', {
        id: consignor.id,
        full_name,
        email,
        contact_number,
        commission_rate: Number(commission_rate),
      })

      showMessage('Consignor updated successfully.')
      await loadData()
    } catch (e) {
      showError(e.message)
    }
  }

  async function handleDeleteConsignor(id) {
    if (!window.confirm('Delete this consignor?')) return

    try {
      await api.del(`consignors.php?id=${id}`)
      showMessage('Consignor deleted successfully.')
      await loadData()
    } catch (e) {
      showError(e.message)
    }
  }

  async function handleCreateItem(e) {
    e.preventDefault()

    try {
      await api.post('consigned_items.php', {
        ...itemForm,
        consignor_id: Number(itemForm.consignor_id),
        price: Number(itemForm.price),
      })

      setItemForm({
        consignor_id: '',
        item_name: '',
        description: '',
        category: '',
        price: '',
        date_received: today,
      })

      showMessage('Consigned item created successfully.')
      await loadData()
    } catch (e) {
      showError(e.message)
    }
  }

  function handleEditItem(item) {
    setEditingItem(item)

    setEditItemForm({
      item_name: item.item_name || '',
      description: item.description || '',
      category: item.category || '',
      price: item.price ?? '',
      date_received: item.date_received || '',
    })
  }

  async function handleSaveItem(e) {
    e.preventDefault()

    try {
      await api.put('consigned_items.php', {
        id: Number(editingItem.id),
        consignor_id: Number(editingItem.consignor_id),
        item_name: editItemForm.item_name,
        description: editItemForm.description,
        category: editItemForm.category,
        price: Number(editItemForm.price),
        date_received: editItemForm.date_received,
        status: editingItem.status,
      })

      setEditingItem(null)
      showMessage('Item updated successfully.')
      await loadData()
    } catch (e) {
      showError(e.message)
    }
  }

  async function handleDeleteItem(id) {
    if (!window.confirm('Delete this item?')) return

    try {
      await api.del(`consigned_items.php?id=${id}`)
      showMessage('Item deleted successfully.')
      await loadData()
    } catch (e) {
      showError(e.message)
    }
  }

  async function handleCreateSale(e) {
    e.preventDefault()

    try {
      await api.post('sales.php', {
        item_id: Number(saleForm.item_id),
        selling_price: Number(saleForm.selling_price),
        sale_date: saleForm.sale_date,
      })

      setSaleForm({
        item_id: '',
        selling_price: '',
        sale_date: today,
      })

      showMessage('Sale recorded successfully.')
      await loadData()
    } catch (e) {
      showError(e.message)
    }
  }

  async function handleEditSale(sale) {
    const selling_price = window.prompt(
      'Selling price:',
      sale.selling_price
    )
    if (selling_price === null) return

    const sale_date = window.prompt('Sale date (YYYY-MM-DD):', sale.sale_date)
    if (sale_date === null) return

    try {
      await api.put('sales.php', {
        id: sale.id,
        selling_price: Number(selling_price),
        sale_date,
      })

      showMessage('Sale updated successfully.')
      await loadData()
    } catch (e) {
      showError(e.message)
    }
  }

  async function handleDeleteSale(id) {
    if (!window.confirm('Delete this sale record?')) return

    try {
      await api.del(`sales.php?id=${id}`)
      showMessage('Sale deleted successfully.')
      await loadData()
    } catch (e) {
      showError(e.message)
    }
  }

  async function handleCreatePayout(e) {
    e.preventDefault()

    try {
      await api.post('payouts.php', {
        consignor_id: Number(payoutForm.consignor_id),
        payout_month: `${payoutForm.payout_month}-01`,
      })

      showMessage('Monthly payout created successfully.')
      await loadData()
    } catch (e) {
      showError(e.message)
    }
  }

  async function handleProcessPayout(id) {
    if (!window.confirm('Mark this payout as paid?')) return

    try {
      await api.put('payouts.php', { id })
      showMessage('Payout marked as paid.')
      await loadData()
    } catch (e) {
      showError(e.message)
    }
  }

  const availableItems = items.filter((item) => item.status === 'available')

  const totalSales = sales.reduce(
    (sum, sale) => sum + Number(sale.selling_price || 0),
    0
  )

  const totalCommission = sales.reduce(
    (sum, sale) => sum + Number(sale.shop_commission || 0),
    0
  )

  const totalPayout = sales.reduce(
    (sum, sale) => sum + Number(sale.consignor_payout || 0),
    0
  )

  const pendingPayouts = payouts.filter(
    (payout) => payout.payout_status === 'pending'
  )

  const reviewItems = items.filter(
    (item) => item.needs_return_review
  )

  const navItems = isStaff
    ? [
        ['overview', 'Overview'],
        ['consignors', 'Consignors'],
        ['items', 'Items'],
        ['sales', 'Sales'],
        ['payouts', 'Payouts'],
      ]
    : [
        ['overview', 'Overview'],
        ['items', 'My Items'],
        ['sales', 'My Sales'],
        ['payouts', 'Payout History'],
      ]

  if (!user) {
    return (
      <main className="login-page">
        {isStaging && (
          <div className="staging">
            STAGING: development branch
          </div>
        )}

        <section className="login-card">
          <div className="brand-mark">KT</div>
          <p className="eyebrow">CONSIGNMENT SHOP MANAGEMENT</p>
          <h1>KonsignaTanaw</h1>
          <p className="muted">
            Manage consignors, items, sales, and monthly payouts in one place.
          </p>

          {error && <div className="alert error">{error}</div>}

          <form onSubmit={handleLogin} className="form-stack">
            <label>
              Email address
              <input
                type="email"
                name="login_email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                required
              />
            </label>

            <label>
              Password
              <input
                type="password"
                name="login_password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </label>

            <button className="primary-button" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <div className="demo-accounts">
            <h3>Demo Accounts</h3>

            <div>
              <strong>Shop Staff</strong>
              <p>Email: admin@gmail.com</p>
              <p>Password: admin123</p>
            </div>

            <div>
              <strong>Consignor</strong>
              <p>Email: yanyan@gmail.com</p>
              <p>Password: 123456789</p>
            </div>
          </div>

          <p className="login-note">
            Sign in using your account provided by the shop.
          </p>
        </section>
      </main>
    )
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark">KT</div>
          <div>
            <strong>KonsignaTanaw</strong>
            <small>Consignment System</small>
          </div>
        </div>

        <p className="nav-heading">MENU</p>

        <nav className="main-nav">
          {navItems.map(([tab, label]) => (
            <button
              key={tab}
              className={activeTab === tab ? 'nav-link active' : 'nav-link'}
              onClick={() => {
                setActiveTab(tab)
                setError('')
                setNotice('')
              }}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="user-mini">
            <div className="avatar">
              {user.full_name?.charAt(0)?.toUpperCase()}
            </div>
            <div>
              <strong>{user.full_name}</strong>
              <small>{isStaff ? 'Shop Staff' : 'Consignor'}</small>
            </div>
          </div>

          <button
            className={activeTab === 'profile' ? 'nav-link active' : 'nav-link'}
            onClick={() => {
              setActiveTab('profile')
              setError('')
              setNotice('')
            }}
          >
            My Profile
          </button>

          <button className="logout-button" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">CONSIGNMENT MANAGEMENT</p>
            <h1>
              {activeTab === 'profile'
                ? 'My Profile'
                : navItems.find(([tab]) => tab === activeTab)?.[1] || 'Overview'}
            </h1>
          </div>
          <div className="topbar-user">
            <span className="role-badge">
              {isStaff ? 'SHOP STAFF' : 'CONSIGNOR'}
            </span>
            <span>{user.full_name}</span>
          </div>
        </header>

        {error && <div className="alert error">{error}</div>}
        {notice && <div className="alert success">{notice}</div>}

        {loading && <p className="muted">Loading records...</p>}

        {activeTab === 'overview' && (
          <>
            <section className="welcome-panel">
              <div>
                <p className="eyebrow">WELCOME BACK</p>
                <h2>Hello, {user.full_name}!</h2>
                <p>
                  {isStaff
                    ? 'Here is an overview of your consignment shop.'
                    : 'Here is an overview of your consigned items and earnings.'}
                </p>
              </div>
              <div className="welcome-icon">KT</div>
            </section>

            <section className="stats-grid">
              {isStaff && (
                <StatCard label="Consignors" value={consignors.length} />
              )}
              <StatCard label={isStaff ? 'Total Items' : 'My Items'} value={items.length} />
              <StatCard label="Available Items" value={availableItems.length} />
              <StatCard label="Recorded Sales" value={sales.length} />
              <StatCard label="Total Sales" value={money(totalSales)} />
              <StatCard label="Your Payout Total" value={money(totalPayout)} />
              {isStaff && (
                <StatCard label="Shop Commission" value={money(totalCommission)} />
              )}
              <StatCard label="Pending Payouts" value={pendingPayouts.length} />
            </section>

            {isStaff && (
              <section className="panel">
                <div className="section-heading">
                  <div>
                    <h2>Items needing return review</h2>
                    <p className="muted">
                      Available items received more than 60 days ago.
                    </p>
                  </div>
                  <span className="count-badge">{reviewItems.length}</span>
                </div>

                {reviewItems.length === 0 ? (
                  <p className="empty-state">No items currently need review.</p>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Item</th>
                          <th>Consignor ID</th>
                          <th>Date received</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reviewItems.map((item) => (
                          <tr key={item.id}>
                            <td>{item.item_name}</td>
                            <td>{item.consignor_id}</td>
                            <td>{item.date_received}</td>
                            <td><span className="status warning">Review</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}
          </>
        )}

        {activeTab === 'consignors' && isStaff && (
          <section className="panel">
            <div className="section-heading">
              <div>
                <h2>Consignor management</h2>
                <p className="muted">Create and manage consignor accounts.</p>
              </div>
            </div>

            <form onSubmit={handleCreateConsignor} className="form-grid">
              <label>
                Full name
                <input
                  value={consignorForm.full_name}
                  onChange={(e) => setConsignorForm({ ...consignorForm, full_name: e.target.value })}
                  required
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  value={consignorForm.email}
                  onChange={(e) => setConsignorForm({ ...consignorForm, email: e.target.value })}
                  required
                />
              </label>
              <label>
                Temporary password
                <input
                  type="password"
                  value={consignorForm.password}
                  onChange={(e) => setConsignorForm({ ...consignorForm, password: e.target.value })}
                  minLength="8"
                  required
                />
              </label>
              <label>
                Contact number
                <input
                  value={consignorForm.contact_number}
                  onChange={(e) => setConsignorForm({ ...consignorForm, contact_number: e.target.value })}
                />
              </label>
              <label>
                Commission rate (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={consignorForm.commission_rate}
                  onChange={(e) => setConsignorForm({ ...consignorForm, commission_rate: e.target.value })}
                  required
                />
              </label>
              <div className="form-action">
                <button className="primary-button">Add Consignor</button>
              </div>
            </form>

            <DataTable
              headers={['Name', 'Email', 'Contact', 'Commission', 'Actions']}
              empty="No consignors found."
            >
              {consignors.map((c) => (
                <tr key={c.id}>
                  <td>{c.full_name}</td>
                  <td>{c.email}</td>
                  <td>{c.contact_number || '—'}</td>
                  <td>{Number(c.commission_rate).toFixed(2)}%</td>
                  <td>
                    <div className="table-actions">
                      <button className="small-button" onClick={() => handleEditConsignor(c)}>Edit</button>
                      <button className="small-button danger-button" onClick={() => handleDeleteConsignor(c.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </DataTable>
          </section>
        )}

        {activeTab === 'items' && (
          <section className="panel">
            {isStaff && (
              <>
                <div className="section-heading">
                  <div>
                    <h2>Add consigned item</h2>
                    <p className="muted">Register an item from a consignor.</p>
                  </div>
                </div>

                <form onSubmit={handleCreateItem} className="form-grid">
                  <label>
                    Consignor
                    <select
                      value={itemForm.consignor_id}
                      onChange={(e) => setItemForm({ ...itemForm, consignor_id: e.target.value })}
                      required
                    >
                      <option value="">Select consignor</option>
                      {consignors.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.full_name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Item name
                    <input
                      value={itemForm.item_name}
                      onChange={(e) => setItemForm({ ...itemForm, item_name: e.target.value })}
                      required
                    />
                  </label>
                  <label>
                    Category
                    <input
                      value={itemForm.category}
                      onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}
                    />
                  </label>
                  <label>
                    Price
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={itemForm.price}
                      onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })}
                      required
                    />
                  </label>
                  <label>
                    Date received
                    <input
                      type="date"
                      value={itemForm.date_received}
                      onChange={(e) => setItemForm({ ...itemForm, date_received: e.target.value })}
                      required
                    />
                  </label>
                  <label>
                    Description
                    <input
                      value={itemForm.description}
                      onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                    />
                  </label>
                  <div className="form-action">
                    <button className="primary-button">Add Item</button>
                  </div>
                </form>
              </>
            )}

            <div className="section-heading table-title">
              <div>
                <h2>{isStaff ? 'All consigned items' : 'My consigned items'}</h2>
                <p className="muted">Current item records and availability.</p>
              </div>
            </div>

            <DataTable
              headers={['Item', 'Category', 'Price', 'Date received', 'Status', 'Actions']}
              empty="No items found."
            >
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.item_name}</strong>
                    {item.needs_return_review && (
                      <small className="sub-note">Over 60 days - review</small>
                    )}
                  </td>
                  <td>{item.category || '—'}</td>
                  <td>{money(item.price)}</td>
                  <td>{item.date_received}</td>
                  <td>
                    <span className={`status ${item.status === 'available' ? 'available' : item.status === 'sold' ? 'paid' : 'neutral'}`}>
                      {item.status}
                    </span>
                  </td>
                  <td>
                    {isStaff ? (
                      <div className="table-actions">
                        <button className="small-button" onClick={() => handleEditItem(item)}>Edit</button>
                        <button className="small-button danger-button" onClick={() => handleDeleteItem(item.id)}>Delete</button>
                      </div>
                    ) : '—'}
                  </td>
                </tr>
              ))}
            </DataTable>
          </section>
        )}

        {activeTab === 'sales' && (
          <section className="panel">
            {isStaff && (
              <>
                <div className="section-heading">
                  <div>
                    <h2>Record a sale</h2>
                    <p className="muted">Commission and consignor payout are calculated by the backend.</p>
                  </div>
                </div>

                <form onSubmit={handleCreateSale} className="form-grid">
                  <label>
                    Available item
                    <select
                      value={saleForm.item_id}
                      onChange={(e) => setSaleForm({ ...saleForm, item_id: e.target.value })}
                      required
                    >
                      <option value="">Select item</option>
                      {availableItems.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.item_name} — {money(item.price)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Selling price
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={saleForm.selling_price}
                      onChange={(e) => setSaleForm({ ...saleForm, selling_price: e.target.value })}
                      required
                    />
                  </label>
                  <label>
                    Sale date
                    <input
                      type="date"
                      value={saleForm.sale_date}
                      onChange={(e) => setSaleForm({ ...saleForm, sale_date: e.target.value })}
                      required
                    />
                  </label>
                  <div className="form-action">
                    <button className="primary-button" disabled={availableItems.length === 0}>
                      Record Sale
                    </button>
                  </div>
                </form>
              </>
            )}

            <div className="section-heading table-title">
              <div>
                <h2>{isStaff ? 'All sales' : 'My sales'}</h2>
                <p className="muted">Sales, shop commission, and consignor earnings.</p>
              </div>
            </div>

            <DataTable
              headers={['Item', 'Consignor', 'Sale date', 'Selling price', 'Commission', 'Consignor payout', ...(isStaff ? ['Actions'] : [])]}
              empty="No sales found."
            >
              {sales.map((sale) => (
                <tr key={sale.id}>
                  <td>{sale.item_name}</td>
                  <td>{sale.consignor_name || 'My account'}</td>
                  <td>{sale.sale_date}</td>
                  <td>{money(sale.selling_price)}</td>
                  <td>{money(sale.shop_commission)}</td>
                  <td>{money(sale.consignor_payout)}</td>
                  {isStaff && (
                    <td>
                      <div className="table-actions">
                        <button className="small-button" onClick={() => handleEditSale(sale)}>Edit</button>
                        <button className="small-button danger-button" onClick={() => handleDeleteSale(sale.id)}>Delete</button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </DataTable>
          </section>
        )}

        {activeTab === 'payouts' && (
          <section className="panel">
            {isStaff && (
              <>
                <div className="section-heading">
                  <div>
                    <h2>Create monthly payout</h2>
                    <p className="muted">The backend calculates monthly sales, commission, and payout totals.</p>
                  </div>
                </div>

                <form onSubmit={handleCreatePayout} className="form-grid">
                  <label>
                    Consignor
                    <select
                      value={payoutForm.consignor_id}
                      onChange={(e) => setPayoutForm({ ...payoutForm, consignor_id: e.target.value })}
                      required
                    >
                      <option value="">Select consignor</option>
                      {consignors.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.full_name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Payout month
                    <input
                      type="month"
                      value={payoutForm.payout_month}
                      onChange={(e) => setPayoutForm({ ...payoutForm, payout_month: e.target.value })}
                      required
                    />
                  </label>
                  <div className="form-action">
                    <button className="primary-button">Create Payout</button>
                  </div>
                </form>
              </>
            )}

            <div className="section-heading table-title">
              <div>
                <h2>{isStaff ? 'All payout records' : 'My payout history'}</h2>
                <p className="muted">Monthly payout records and payment status.</p>
              </div>
            </div>

            <DataTable
              headers={['Consignor', 'Payout month', 'Total sales', 'Commission', 'Payout amount', 'Status', ...(isStaff ? ['Actions'] : [])]}
              empty="No payout records found."
            >
              {payouts.map((payout) => (
                <tr key={payout.id}>
                  <td>{payout.consignor_name || 'My account'}</td>
                  <td>{String(payout.payout_month).slice(0, 7)}</td>
                  <td>{money(payout.total_sales)}</td>
                  <td>{money(payout.total_commission)}</td>
                  <td><strong>{money(payout.total_payout)}</strong></td>
                  <td>
                    <span className={`status ${payout.payout_status === 'paid' ? 'paid' : 'pending'}`}>
                      {payout.payout_status}
                    </span>
                  </td>
                  {isStaff && (
                    <td>
                      {payout.payout_status === 'pending' ? (
                        <button
                          className="small-button"
                          onClick={() => handleProcessPayout(payout.id)}
                        >
                          Mark as paid
                        </button>
                      ) : (
                        <span className="muted">Processed</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </DataTable>
          </section>
        )}

        {activeTab === 'profile' && (
          <section className="panel">
            <div className="section-heading">
              <div>
                <h2>My Profile</h2>
                <p className="muted">
                  View your account information and manage your password.
                </p>
              </div>
            </div>

            <div className="form-grid">
              <label>
                Full Name
                <input value={user.full_name} readOnly />
              </label>

              <label>
                Email Address
                <input value={user.email} readOnly />
              </label>

              <label>
                Account Role
                <input
                  value={isStaff ? 'Shop Staff' : 'Consignor'}
                  readOnly
                />
              </label>
            </div>

            <div className="section-heading table-title">
              <div>
                <h2>Change Password</h2>
                <p className="muted">
                  Enter your current password and choose a new password.
                </p>
              </div>
            </div>

            <form onSubmit={handleChangePassword} className="form-stack">
              <label>
                Current Password
                <input
                  type="password"
                  autoComplete="current-password"
                  value={passwordForm.current_password}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      current_password: e.target.value,
                    })
                  }
                  required
                />
              </label>

              <label>
                New Password
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={passwordForm.new_password}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      new_password: e.target.value,
                    })
                  }
                  required
                />
              </label>

              <label>
                Confirm New Password
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={passwordForm.confirm_password}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      confirm_password: e.target.value,
                    })
                  }
                  required
                />
              </label>

              <div className="form-action">
                <button className="primary-button" type="submit">
                  Change Password
                </button>
              </div>
            </form>
          </section>
        )}

        {editingItem && (
          <div
            className="modal-overlay"
            onClick={() => setEditingItem(null)}
          >
            <section
              className="edit-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="section-heading">
                <div>
                  <p className="eyebrow">ITEM MANAGEMENT</p>
                  <h2>Edit Consigned Item</h2>
                  <p className="muted">
                    Update the item information below.
                  </p>
                </div>

                <button
                  type="button"
                  className="modal-close"
                  onClick={() => setEditingItem(null)}
                >
                  ×
                </button>
              </div>

              <form onSubmit={handleSaveItem} className="form-stack">
                <label>
                  Item name
                  <input
                    value={editItemForm.item_name}
                    onChange={(e) =>
                      setEditItemForm({
                        ...editItemForm,
                        item_name: e.target.value,
                      })
                    }
                    required
                  />
                </label>

                <label>
                  Category
                  <input
                    value={editItemForm.category}
                    onChange={(e) =>
                      setEditItemForm({
                        ...editItemForm,
                        category: e.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Description
                  <input
                    value={editItemForm.description}
                    onChange={(e) =>
                      setEditItemForm({
                        ...editItemForm,
                        description: e.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Price
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={editItemForm.price}
                    onChange={(e) =>
                      setEditItemForm({
                        ...editItemForm,
                        price: e.target.value,
                      })
                    }
                    required
                  />
                </label>

                <label>
                  Date received
                  <input
                    type="date"
                    value={editItemForm.date_received}
                    onChange={(e) =>
                      setEditItemForm({
                        ...editItemForm,
                        date_received: e.target.value,
                      })
                    }
                    required
                  />
                </label>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="cancel-button"
                    onClick={() => setEditingItem(null)}
                  >
                    Cancel
                  </button>

                  <button type="submit" className="primary-button">
                    Save Changes
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        <footer className="app-footer">
          KonsignaTanaw · Consignment Shop Payout System
        </footer>
      </main>
    </div>
  )
}

function StatCard({ label, value }) {
  return (
    <article className="stat-card">
      <p>{label}</p>
      <strong>{value}</strong>
    </article>
  )
}

function DataTable({ headers, children, empty }) {
  const hasRows = Array.isArray(children) ? children.length > 0 : Boolean(children)

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {headers.map((header) => <th key={header}>{header}</th>)}
          </tr>
        </thead>
        <tbody>
          {hasRows ? children : (
            <tr>
              <td colSpan={headers.length} className="empty-state">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

export default App
