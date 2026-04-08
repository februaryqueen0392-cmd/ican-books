import React, { useState, useEffect, useRef } from 'react';
import './index.css';
import { toJpeg } from 'html-to-image';

const API_BASE = 'http://localhost:3001';
const API_KEY = import.meta.env.VITE_API_KEY || '';

const apiFetch = async (url, options = {}) => {
  const headers = {};
  if (API_KEY) {
    headers['Authorization'] = `Bearer ${API_KEY}`;
  }
  if (options.body) {
    headers['Content-Type'] = 'application/json';
  }
  return fetch(url, { ...options, headers: { ...headers, ...options.headers } });
};

function App() {
  const [orders, setOrders] = useState([]);
  const [tally, setTally] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [filteredSuggestions, setFilteredSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [bookName, setBookName] = useState('');
  const [tag, setTag] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);

  // Pending reminder from previous dates
  const [pendingFromBefore, setPendingFromBefore] = useState([]);
  const [showReminder, setShowReminder] = useState(false);

  // Current book submission
  const [currentBookFocus, setCurrentBookFocus] = useState('');

  // Inline editing
  const [editingId, setEditingId] = useState(null);
  const [editBookName, setEditBookName] = useState('');
  const [editFilteredSuggestions, setEditFilteredSuggestions] = useState([]);
  const [editShowSuggestions, setEditShowSuggestions] = useState(false);

  // States for Image Export
  const [exportImage, setExportImage] = useState(null);
  const [isExporting, setIsExporting] = useState(false);

  const inputRef = useRef(null);
  const summaryRef = useRef(null);

  useEffect(() => {
    fetchData();
  }, [selectedDate]);

  useEffect(() => {
    fetchSuggestions();
    checkPendingFromPreviousDates();
  }, []);

  // Check for pending orders from dates before today
  const checkPendingFromPreviousDates = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const response = await apiFetch(`${API_BASE}/api/orders`);
      const data = await response.json();
      const oldPending = data.orders.filter(o => o.orderDate < today && !o.isOrdered);
      if (oldPending.length > 0) {
        setPendingFromBefore(oldPending);
        setShowReminder(true);
      }
    } catch (error) {
      console.error('Error checking pending orders:', error);
    }
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const url = `${API_BASE}/api/orders?date=${selectedDate}`;
      const response = await apiFetch(url);
      const data = await response.json();
      setOrders(data.orders);
      setTally(data.tally);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching orders:', error);
      setLoading(false);
    }
    // Also refresh pending orders
    refreshPendingFromPreviousDates();
  };

  const refreshPendingFromPreviousDates = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const response = await apiFetch(`${API_BASE}/api/orders`);
      const data = await response.json();
      const oldPending = data.orders.filter(o => o.orderDate < today && !o.isOrdered);
      setPendingFromBefore(oldPending);
      if (oldPending.length === 0) setShowReminder(false);
    } catch (error) {
      console.error('Error refreshing pending orders:', error);
    }
  };

  const fetchSuggestions = async () => {
    try {
      const response = await apiFetch(`${API_BASE}/api/suggestions`);
      const data = await response.json();
      setSuggestions(data);
    } catch (error) {
      console.error('Error fetching suggestions:', error);
    }
  };

  // Submit just the current book as a pending entry
  const handleAddCurrentBook = async () => {
    if (!currentBookFocus.trim()) return;
    try {
      const response = await apiFetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        body: JSON.stringify({ bookName: '', tag, orderDate: selectedDate, currentBook: currentBookFocus }),
      });
      if (response.ok) {
        setCurrentBookFocus('');
        fetchData();
      }
    } catch (error) {
      console.error('Error adding current book:', error);
    }
  };

  // Submit full entry when book name is known
  const handleAddOrder = async (e) => {
    e.preventDefault();
    if (!bookName.trim()) return;

    try {
      const response = await apiFetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        body: JSON.stringify({ bookName, tag, orderDate: selectedDate, currentBook: currentBookFocus }),
      });
      if (response.ok) {
        setBookName('');
        fetchData();
        inputRef.current?.focus();
      }
    } catch (error) {
      console.error('Error adding order:', error);
    }
  };

  const toggleOrdered = async (id) => {
    try {
      const response = await apiFetch(`${API_BASE}/api/orders/${id}/toggle`, {
        method: 'PUT',
      });
      if (response.ok) {
        fetchData();
      }
    } catch (error) {
      console.error('Error toggling status:', error);
    }
  };

  const handleDeleteOrder = async (id) => {
    try {
      const response = await apiFetch(`${API_BASE}/api/orders/${id}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        fetchData();
      }
    } catch (error) {
      console.error('Error deleting order:', error);
    }
  };

  // Inline edit for finalizing/editing book name
  const startEditing = (order) => {
    setEditingId(order.id);
    setEditBookName(order.bookName || '');
    setEditShowSuggestions(false);
    setEditFilteredSuggestions([]);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditBookName('');
    setEditShowSuggestions(false);
    setEditFilteredSuggestions([]);
  };

  const handleEditInputChange = (val) => {
    setEditBookName(val);
    if (val.trim()) {
      const filtered = suggestions.filter(s =>
        s.toLowerCase().includes(val.toLowerCase())
      );
      setEditFilteredSuggestions(filtered);
      setEditShowSuggestions(true);
    } else {
      setEditShowSuggestions(false);
    }
  };

  const selectEditSuggestion = (s) => {
    setEditBookName(s);
    setEditShowSuggestions(false);
  };

  const saveBookName = async (id) => {
    if (!editBookName.trim()) return;
    try {
      const response = await apiFetch(`${API_BASE}/api/orders/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ bookName: editBookName }),
      });
      if (response.ok) {
        setEditingId(null);
        setEditBookName('');
        setEditShowSuggestions(false);
        setEditFilteredSuggestions([]);
        fetchData();
      }
    } catch (error) {
      console.error('Error updating book name:', error);
    }
  };

  const selectSuggestion = (s) => {
    setBookName(s);
    setShowSuggestions(false);
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setBookName(val);

    if (val.trim()) {
      const filtered = suggestions.filter(s =>
        s.toLowerCase().includes(val.toLowerCase())
      );
      setFilteredSuggestions(filtered);
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
    }
  };

  const handleDownloadImage = async () => {
    if (!exportImage) return;
    try {
      const res = await fetch(exportImage);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `Academy_Book_Tally_${selectedDate}.jpg`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error('Download failed, using fallback', err);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = exportImage;
      a.download = `Academy_Book_Tally_${selectedDate}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const generateAndShowImage = () => {
    if (tally.length === 0) {
      alert("No data to export for this date.");
      return;
    }

    if (!summaryRef.current) {
      return;
    }

    setIsExporting(true);
    document.body.classList.add('export-mode');

    toJpeg(summaryRef.current, {
      quality: 0.95,
      backgroundColor: '#1E293B',
      cacheBust: true,
      pixelRatio: 2,
      style: {
        margin: '0',
        position: 'relative',
        top: '0'
      },
      filter: (node) => {
        if (node.dataset && node.dataset.html2canvasIgnore === 'true') {
          return false;
        }
        return true;
      }
    })
      .then((dataUrl) => {
        setExportImage(dataUrl);
      })
      .catch((err) => {
        console.error('html-to-image failed!', err);
        alert("Error generating image.");
      })
      .finally(() => {
        setIsExporting(false);
        document.body.classList.remove('export-mode');
      });
  };

  return (
    <div className="container">
      {exportImage && (
        <div className="image-modal-overlay">
          <div className="image-modal-content">
            <h3>Your Image is Ready</h3>
            <p>Right-click (or long-press on mobile) on the image below and select "Save Image As...".</p>
            <img src={exportImage} alt="Daily Summary Export" className="exported-img" />
            <div style={{ marginTop: '1.5rem', display: 'flex', gap: '1rem', justifyContent: 'center' }}>
              <button onClick={handleDownloadImage} className="download-btn-force" style={{ border: 'none', cursor: 'pointer' }}>
                Attempt Direct Download
              </button>
              <button className="secondary" onClick={() => setExportImage(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      <header className="header" style={{ filter: exportImage ? 'blur(4px)' : 'none' }}>
        <h1>Academy Book Orders</h1>
        <p style={{ color: 'var(--text-muted)' }}>Daily book management & tracking</p>
      </header>

      <div className="date-view-selector" style={{ filter: exportImage ? 'blur(4px)' : 'none' }}>
        <span style={{ fontWeight: '500', color: 'var(--text-muted)' }}>View Orders For:</span>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
        />
      </div>

      {/* Reminder for pending orders from previous dates */}
      {showReminder && pendingFromBefore.length > 0 && (
        <div style={{ marginBottom: '1.5rem', background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '12px', padding: '1rem 1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <span style={{ fontSize: '1.1rem' }}>⏰</span>
                <strong style={{ color: '#f59e0b', fontSize: '0.95rem' }}>
                  {pendingFromBefore.length} Pending Order{pendingFromBefore.length > 1 ? 's' : ''} From Previous Date{pendingFromBefore.length > 1 ? 's' : ''}
                </strong>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {pendingFromBefore.slice(0, 5).map((order, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'rgba(0,0,0,0.2)', borderRadius: '8px', padding: '0.35rem 0.6rem', fontSize: '0.8rem' }}>
                    <span style={{ color: '#f59e0b' }}>{order.currentBook || 'Unfinalized'}</span>
                    <span style={{ color: 'var(--text-muted)' }}>—</span>
                    <span style={{ color: 'var(--text-muted)' }}>{order.tag || 'No student'}</span>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>({order.orderDate})</span>
                  </div>
                ))}
                {pendingFromBefore.length > 5 && (
                  <div style={{ background: 'rgba(245,158,11,0.15)', borderRadius: '8px', padding: '0.35rem 0.6rem', fontSize: '0.8rem', color: '#f59e0b' }}>
                    +{pendingFromBefore.length - 5} more
                  </div>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', marginLeft: '1rem' }}>
              <button style={{ fontSize: '0.8rem', padding: '0.4rem 0.8rem', background: 'rgba(245,158,11,0.2)', color: '#f59e0b', border: '1px solid rgba(245,158,11,0.3)' }} onClick={() => { setShowReminder(false); }}>
                Dismiss
              </button>
              <button style={{ fontSize: '0.8rem', padding: '0.4rem 0.8rem', background: 'linear-gradient(45deg, #f59e0b, #f97316)' }} onClick={() => { setShowReminder(false); setSelectedDate(new Date().toISOString().split('T')[0]); window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); }}>
                Review Below
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="layout-grid" style={{ filter: exportImage ? 'blur(4px)' : 'none' }}>
        {/* Left Side: Forms and Details */}
        <div className="main-content">
          <div className="glass-card">
            <h2>New Entry for {selectedDate}</h2>

            {/* Quick Entry: Teacher just enters current book */}
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.5rem', display: 'block' }}>
                Quick Entry — Teacher enters what they're working on
              </label>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  placeholder="Current Book / Lesson"
                  value={currentBookFocus}
                  onChange={(e) => setCurrentBookFocus(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddCurrentBook()}
                  style={{ flex: 1, minWidth: '150px' }}
                />
                <input
                  type="text"
                  placeholder="Student / Class"
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  style={{ width: '140px' }}
                />
                <button onClick={handleAddCurrentBook} style={{ background: 'linear-gradient(45deg, #f59e0b, #f97316)' }}>
                  Submit
                </button>
              </div>
            </div>

            {/* Optional: Full entry when book name is known */}
            <details style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '1rem', marginTop: '0.5rem' }}>
              <summary style={{ cursor: 'pointer', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Add with known book name…
              </summary>
              <form onSubmit={handleAddOrder} className="form-group" style={{ marginTop: '0.75rem' }}>
                <div className="input-row" style={{ position: 'relative' }}>
                  <input
                    ref={inputRef}
                    type="text"
                    placeholder="Type book name..."
                    value={bookName}
                    onChange={handleInputChange}
                    onFocus={() => bookName.trim() && setShowSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                    autoComplete="off"
                  />
                  {showSuggestions && filteredSuggestions.length > 0 && (
                    <div className="suggestions-list">
                      {filteredSuggestions.map((s, i) => (
                        <div key={i} className="suggestion-item" onClick={() => selectSuggestion(s)}>
                          {s}
                        </div>
                      ))}
                    </div>
                  )}
                  <button type="submit">Add</button>
                </div>
              </form>
            </details>
          </div>

          <div className="glass-card">
            <h2>Orders Detail</h2>
            {loading ? (
              <div className="empty-state">Loading...</div>
            ) : orders.length === 0 ? (
              <div className="empty-state">No orders for this date.</div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Book Name</th>
                    <th>Current Book</th>
                    <th>Tag</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.slice().reverse().map((order) => (
                    <tr key={order.id} className={`animate-in order-row ${order.isOrdered ? 'is-ordered' : ''} ${!order.bookName ? 'needs-finalizing' : ''}`}>
                      <td style={{ width: '60px' }}>
                        <button
                          onClick={() => toggleOrdered(order.id)}
                          className={`icon-btn ordered-toggle ${order.isOrdered ? 'is-ordered' : ''}`}
                          title={order.isOrdered ? "Mark as Pending" : "Mark as Ordered"}
                        >
                          {order.isOrdered ? "Done" : "Pending"}
                        </button>
                      </td>
                      <td>
                        {editingId === order.id ? (
                          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', position: 'relative' }}>
                            <input
                              type="text"
                              value={editBookName}
                              onChange={(e) => handleEditInputChange(e.target.value)}
                              onFocus={() => editBookName.trim() && setEditShowSuggestions(true)}
                              onBlur={() => setTimeout(() => setEditShowSuggestions(false), 200)}
                              onKeyDown={(e) => e.key === 'Enter' && saveBookName(order.id)}
                              style={{ flex: 1, margin: 0, fontSize: '0.85rem' }}
                              autoFocus
                            />
                            <button className="icon-btn" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }} onClick={() => saveBookName(order.id)}>Save</button>
                            <button className="icon-btn" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }} onClick={cancelEditing}>✕</button>
                            {editShowSuggestions && editFilteredSuggestions.length > 0 && (
                              <div className="suggestions-list" style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50 }}>
                                {editFilteredSuggestions.map((s, i) => (
                                  <div key={i} className="suggestion-item" onMouseDown={() => selectEditSuggestion(s)}>
                                    {s}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : !order.bookName ? (
                          <>
                            <div style={{ fontWeight: '500', color: '#f59e0b' }}>
                              ⚠ To Be Finalized
                            </div>
                            <button className="icon-btn" style={{ marginTop: '0.25rem', padding: '0.15rem 0.4rem', fontSize: '0.7rem', background: 'rgba(245,158,11,0.15)', color: '#f59e0b' }} onClick={() => startEditing(order)}>
                              Finalize
                            </button>
                          </>
                        ) : (
                          <div style={{ fontWeight: '500' }}>{order.bookName}</div>
                        )}
                      </td>
                      <td style={{ color: order.currentBook ? 'var(--accent)' : 'var(--text-muted)' }}>
                        {order.currentBook || '—'}
                      </td>
                      <td style={{ color: 'var(--text-muted)' }}>{order.tag || '-'}</td>
                      <td style={{ textAlign: 'right' }}>
                        {editingId !== order.id && order.bookName && (
                          <button className="icon-btn" style={{ marginRight: '0.25rem', fontSize: '0.75rem', background: 'rgba(99,102,241,0.1)', color: '#818cf8' }} onClick={() => startEditing(order)}>Edit</button>
                        )}
                        <button className="danger icon-btn" onClick={() => handleDeleteOrder(order.id)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Right Side: Tally Summary */}
        <div className="sidebar">
          <div className="glass-card" ref={summaryRef} style={{ position: 'sticky', top: '2rem' }}>
            <h2>Daily Summary</h2>
            {tally.length === 0 ? (
              <div className="empty-state" style={{ padding: '1rem' }}>No data for {selectedDate}.</div>
            ) : (
              <>
                <div className="tally-list" style={{ marginBottom: '1.5rem' }}>
                  {tally.map((item, idx) => (
                    <div key={idx} className="tally-row">
                      <div className="tally-info">
                        <span className="tally-name">{item.name}</span>
                        <span className="tally-status">
                          {item.orderedQuantity} ordered / {item.quantity - item.orderedQuantity} pending
                        </span>
                      </div>
                      <span className="count-badge">{item.quantity}</span>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ textAlign: 'center', fontSize: '1.1rem', fontWeight: 'bold' }}>
                    Total: {orders.length} Books
                  </div>
                  <button className="secondary" onClick={generateAndShowImage} disabled={isExporting} data-html2canvas-ignore="true" style={{ width: '100%', background: 'linear-gradient(45deg, #10b981, #34d399)' }}>
                    {isExporting ? "Generating..." : "Download as an image"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <footer style={{ marginTop: '3rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', filter: exportImage ? 'blur(4px)' : 'none' }}>
        Desktop & Mobile Friendly • Autotally v3.0
      </footer>

      {/* All Pending Orders Section */}
      {pendingFromBefore.length > 0 && (
        <div className="glass-card" style={{ marginTop: '2rem', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
          <h2 style={{ color: '#f59e0b' }}>⏰ All Pending Orders (Previous Dates)</h2>
          <table>
            <thead>
              <tr>
                <th>Order Date</th>
                <th>Book Name</th>
                <th>Current Book</th>
                <th>Tag</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pendingFromBefore.slice().reverse().map((order) => (
                <tr key={order.id} className={`animate-in order-row ${!order.bookName ? 'needs-finalizing' : ''}`}>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{order.orderDate}</td>
                  <td>
                    {editingId === order.id ? (
                      <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', position: 'relative' }}>
                        <input
                          type="text"
                          value={editBookName}
                          onChange={(e) => handleEditInputChange(e.target.value)}
                          onFocus={() => editBookName.trim() && setEditShowSuggestions(true)}
                          onBlur={() => setTimeout(() => setEditShowSuggestions(false), 200)}
                          onKeyDown={(e) => e.key === 'Enter' && saveBookName(order.id)}
                          style={{ flex: 1, margin: 0, fontSize: '0.85rem' }}
                          autoFocus
                        />
                        <button className="icon-btn" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }} onClick={() => saveBookName(order.id)}>Save</button>
                        <button className="icon-btn" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }} onClick={cancelEditing}>✕</button>
                        {editShowSuggestions && editFilteredSuggestions.length > 0 && (
                          <div className="suggestions-list" style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50 }}>
                            {editFilteredSuggestions.map((s, i) => (
                              <div key={i} className="suggestion-item" onMouseDown={() => selectEditSuggestion(s)}>
                                {s}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : !order.bookName ? (
                      <>
                        <div style={{ fontWeight: '500', color: '#f59e0b' }}>⚠ To Be Finalized</div>
                        <button className="icon-btn" style={{ marginTop: '0.25rem', padding: '0.15rem 0.4rem', fontSize: '0.7rem', background: 'rgba(245,158,11,0.15)', color: '#f59e0b' }} onClick={() => startEditing(order)}>
                          Finalize
                        </button>
                      </>
                    ) : (
                      <div style={{ fontWeight: '500' }}>{order.bookName}</div>
                    )}
                  </td>
                  <td style={{ color: order.currentBook ? 'var(--accent)' : 'var(--text-muted)' }}>{order.currentBook || '—'}</td>
                  <td style={{ color: 'var(--text-muted)' }}>{order.tag || '-'}</td>
                  <td style={{ textAlign: 'right' }}>
                    {editingId !== order.id && order.bookName && (
                      <button className="icon-btn" style={{ marginRight: '0.25rem', fontSize: '0.75rem', background: 'rgba(99,102,241,0.1)', color: '#818cf8' }} onClick={() => startEditing(order)}>Edit</button>
                    )}
                    <button className="icon-btn" style={{ marginRight: '0.25rem', fontSize: '0.75rem', background: 'rgba(16,185,129,0.1)', color: '#10b981' }} onClick={() => toggleOrdered(order.id)}>Done</button>
                    <button className="danger icon-btn" onClick={() => handleDeleteOrder(order.id)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default App;
