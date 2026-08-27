const express = require('express');
const router = express.Router();
const { db, createNotification } = require('../db');
const { authRequired } = require('../middleware/auth');

router.use(authRequired);

function generateTxnId() {
  return 'TXN-' + Date.now() + '-' + Math.floor(100 + Math.random() * 900);
}

// POST /api/payments/pay - Process online fee payment (Simulated UPI/Card)
router.post('/pay', (req, res) => {
  const { student_id, amount, payment_method } = req.body;
  const targetStudentId = student_id || req.user.id;

  if (!amount || !payment_method) {
    return res.status(400).json({ error: 'Amount and payment method are required' });
  }

  try {
    const txnId = generateTxnId();

    const tx = db.transaction(() => {
      // Record payment
      db.prepare(`
        INSERT INTO fee_payments (student_id, amount, payment_method, transaction_id)
        VALUES (?, ?, ?, ?)
      `).run(targetStudentId, amount, payment_method, txnId);

      // Update student fees record
      const student = db.prepare('SELECT fees_amount_due FROM students WHERE user_id = ?').get(targetStudentId);
      const newDue = Math.max(0, (student ? student.fees_amount_due : 0) - amount);
      const newStatus = newDue === 0 ? 'paid' : 'pending';

      db.prepare(`
        UPDATE students
        SET fees_amount_due = ?, fees_status = ?
        WHERE user_id = ?
      `).run(newDue, newStatus, targetStudentId);

      return { txnId, newDue, newStatus };
    });

    const result = tx();

    // Log activity & create notifications
    db.prepare(`
      INSERT INTO activity_logs (user_id, student_id, description, type)
      VALUES (?, ?, ?, 'payment')
    `).run(req.user.id, targetStudentId, `Paid fee ₹${amount.toLocaleString()} via ${payment_method} (Txn: ${result.txnId})`);

    createNotification(
      targetStudentId,
      'Fee Payment Successful',
      `Payment of ₹${amount.toLocaleString()} via ${payment_method} confirmed. Transaction ID: ${result.txnId}`,
      'success'
    );

    res.status(200).json({
      message: 'Payment processed successfully',
      transaction_id: result.txnId,
      amount,
      fees_status: result.newStatus,
      fees_amount_due: result.newDue
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/payments/history - Get payment receipts history
router.get('/history', (req, res) => {
  const studentId = req.query.student_id || req.user.id;
  try {
    const rows = db.prepare(`
      SELECT fp.*, u.name as student_name
      FROM fee_payments fp
      JOIN users u ON u.id = fp.student_id
      WHERE fp.student_id = ?
      ORDER BY fp.id DESC
    `).all(studentId);
    res.json({ payments: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
