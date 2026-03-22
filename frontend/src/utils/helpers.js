// Format currency
export const formatCurrency = (amount, currency = 'USD') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount ?? 0);

// Format date
export const formatDate = (date, opts = {}) =>
  new Intl.DateTimeFormat('en-US', {
    year: 'numeric', month: 'short', day: 'numeric', ...opts
  }).format(new Date(date));

export const formatRelative = (date) => {
  const diff = Date.now() - new Date(date).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1)  return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24)   return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30)    return `${days}d ago`;
  return formatDate(date);
};

// Status color map
export const statusColors = {
  pending:           'badge-warning',
  payment_pending:   'badge-warning',
  confirmed:         'badge-primary',
  processing:        'badge-primary',
  shipped:           'badge-primary',
  out_for_delivery:  'badge-primary',
  delivered:         'badge-success',
  cancelled:         'badge-danger',
  refunded:          'badge-gray',
  returned:          'badge-gray',
  active:            'badge-success',
  suspended:         'badge-danger',
  rejected:          'badge-danger',
  draft:             'badge-gray',
  archived:          'badge-gray',
  out_of_stock:      'badge-warning'
};

export const statusLabels = {
  pending:           'Pending',
  payment_pending:   'Awaiting Payment',
  confirmed:         'Confirmed',
  processing:        'Processing',
  shipped:           'Shipped',
  out_for_delivery:  'Out for Delivery',
  delivered:         'Delivered',
  cancelled:         'Cancelled',
  refunded:          'Refunded',
  returned:          'Returned',
  active:            'Active',
  suspended:         'Suspended',
  rejected:          'Rejected',
  draft:             'Draft',
  archived:          'Archived',
  out_of_stock:      'Out of Stock'
};

// Truncate text
export const truncate = (text, max = 80) =>
  text?.length > max ? text.slice(0, max) + '…' : text;

// Calculate discount %
export const discountPercent = (price, comparePrice) =>
  comparePrice > price ? Math.round((1 - price / comparePrice) * 100) : 0;

// Generate avatar initials
export const initials = (name = '') =>
  name.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase();

// Clsx helper
export const cn = (...classes) => classes.filter(Boolean).join(' ');

// Pagination range
export const paginationRange = (current, total) => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, '...', total];
  if (current >= total - 3) return [1, '...', total - 4, total - 3, total - 2, total - 1, total];
  return [1, '...', current - 1, current, current + 1, '...', total];
};
