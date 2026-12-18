/**
 * Date & fine calculation utilities for library borrow/return workflows.
 */

function addDays(dateInput, days) {
  const d = new Date(dateInput);
  d.setDate(d.getDate() + days);
  return d;
}

function toMySQLDateTime(dateInput = new Date()) {
  const d = new Date(dateInput);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/**
 * Calculate overdue whole days between due_date and return_date (or now).
 */
function calculateOverdueDays(dueDateInput, compareDateInput = new Date()) {
  const due = new Date(dueDateInput);
  const compare = new Date(compareDateInput);

  // Compare by calendar date at midnight to be fair to borrowers
  const dueDay = Date.UTC(due.getFullYear(), due.getMonth(), due.getDate());
  const compareDay = Date.UTC(compare.getFullYear(), compare.getMonth(), compare.getDate());

  const diffMs = compareDay - dueDay;
  if (diffMs <= 0) return 0;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

function calculateFine(dueDateInput, returnDateInput = new Date(), finePerDay = 5) {
  const overdueDays = calculateOverdueDays(dueDateInput, returnDateInput);
  return {
    overdueDays,
    fineAmount: overdueDays * finePerDay,
  };
}

module.exports = {
  addDays,
  toMySQLDateTime,
  calculateOverdueDays,
  calculateFine,
};
