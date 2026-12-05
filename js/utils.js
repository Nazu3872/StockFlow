/* StockFlow — shared helpers (ES6, no dependencies) */
(function (global) {
  'use strict';

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  const Utils = {
    /** Short, collision-resistant id. */
    uid(prefix = 'id') {
      return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    },

    /** Avoid floating point noise for money math. */
    round(value) {
      return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
    },

    money(value) {
      const n = Number(value) || 0;
      const sign = n < 0 ? '-' : '';
      return sign + '$' + Math.abs(n).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    },

    number(value) {
      return (Number(value) || 0).toLocaleString('en-US');
    },

    date(iso) {
      const d = new Date(iso);
      if (isNaN(d)) return '—';
      return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
    },

    dateTime(iso) {
      const d = new Date(iso);
      if (isNaN(d)) return '—';
      let h = d.getHours();
      const suffix = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} · ${h}:${pad(d.getMinutes())} ${suffix}`;
    },

    timeAgo(iso) {
      const then = new Date(iso).getTime();
      if (isNaN(then)) return '—';
      const diff = Date.now() - then;
      if (diff < 45 * 1000) return 'just now';
      const mins = Math.floor(diff / 60000);
      if (mins < 60) return `${mins} min ago`;
      const hours = Math.floor(mins / 60);
      if (hours < 24) return `${hours} hr${hours > 1 ? 's' : ''} ago`;
      const days = Math.floor(hours / 24);
      if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`;
      return Utils.date(iso);
    },

    escapeHtml(value) {
      return String(value ?? '').replace(/[&<>"']/g, (ch) => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
      ));
    },

    debounce(fn, wait = 180) {
      let timer = null;
      return function debounced(...args) {
        clearTimeout(timer);
        timer = setTimeout(() => fn.apply(this, args), wait);
      };
    },

    clamp(value, min, max) {
      return Math.min(max, Math.max(min, Number(value) || 0));
    },

    /** Group items into { label, items } buckets using a date formatter. */
    groupByDate(items, getIso) {
      const groups = new Map();
      const today = new Date();
      const yesterday = new Date(Date.now() - 864e5);
      const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

      items.forEach((item) => {
        const d = new Date(getIso(item));
        let label;
        if (sameDay(d, today)) label = 'Today';
        else if (sameDay(d, yesterday)) label = 'Yesterday';
        else label = `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
        if (!groups.has(label)) groups.set(label, []);
        groups.get(label).push(item);
      });
      return [...groups.entries()].map(([label, items]) => ({ label, items }));
    }
  };

  global.Utils = Utils;
})(typeof window !== 'undefined' ? window : globalThis);
