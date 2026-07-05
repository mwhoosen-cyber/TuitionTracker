const TUTORS = ['WH', 'YD'];

// ===== Month helpers (shared by payments, ledger, settlement, dashboard) =====
function currentMonthStr() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonth(val) {
    if (!val) return '—';
    const [y, m] = val.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' });
}

function formatMonthShort(val) {
    if (!val) return '—';
    const [y, m] = val.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-ZA', { month: 'short', year: 'numeric' });
}

// The month a payment counts towards — falls back to the received date for old records
function paymentForMonth(p) {
    return p.for_month || (p.date || '').slice(0, 7);
}

// <option> list covering next month + last 12 months; always includes `extra` if given
function buildMonthOptions(selected, extra) {
    const now = new Date();
    const vals = [];
    for (let i = -1; i < 13; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        vals.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }
    if (extra && !vals.includes(extra)) vals.push(extra);
    return vals.map(v => `<option value="${v}" ${v === selected ? 'selected' : ''}>${formatMonth(v)}</option>`).join('');
}

function paymentDescription(receivedBy, forMonth, comment) {
    let desc = `Payment received (${receivedBy})`;
    if (forMonth) desc += ` — for ${formatMonth(forMonth)}`;
    if (comment) desc += ` — ${comment}`;
    return desc;
}

const Payments = {
    async render(el) {
        const wsId = getWorkspaceId();
        el.innerHTML = '<div class="spinner"></div>';

        const [studentsRes, paymentsRes] = await Promise.all([
            db.from('students').select('id, name').eq('workspace_id', wsId).order('name'),
            db.from('payments').select('*, students(name)').eq('workspace_id', wsId).order('date', { ascending: false }).order('created_at', { ascending: false }).limit(50)
        ]);

        const students = studentsRes.data || [];
        const payments = paymentsRes.data || [];

        el.innerHTML = `
            <div class="card mb-24">
                <div class="card-header">
                    <h3>Log Payment</h3>
                </div>
                <form id="payment-form">
                    <div class="form-row">
                        <div class="form-group">
                            <label>Student</label>
                            <select id="pay-student" required>
                                <option value="">Select student...</option>
                                ${students.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Received By</label>
                            <select id="pay-received-by" required>
                                <option value="">Who received it?</option>
                                ${TUTORS.map(t => `<option value="${t}">${t}</option>`).join('')}
                            </select>
                        </div>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label>Amount (R)</label>
                            <input type="number" id="pay-amount" step="0.01" min="0.01" required placeholder="0.00">
                        </div>
                        <div class="form-group">
                            <label>Date Received</label>
                            <input type="date" id="pay-date" value="${todayStr()}">
                        </div>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label>For Month</label>
                            <select id="pay-for-month">${buildMonthOptions(currentMonthStr())}</select>
                            <small class="text-muted">The month this payment covers — can differ from the date received</small>
                        </div>
                        <div class="form-group">
                            <label>Comment</label>
                            <input type="text" id="pay-comment" placeholder="Optional note">
                        </div>
                    </div>
                    <div id="pay-quick-btns" class="quick-actions mb-16" style="display:none"></div>
                    <button type="submit" class="btn btn-success btn-full">Log Payment</button>
                </form>
            </div>

            <div class="card">
                <div class="card-header">
                    <h3>Payment History</h3>
                </div>
                ${payments.length === 0 ? '<p class="text-muted text-center">No payments recorded yet.</p>' : `
                    <div class="table-wrapper">
                        <table>
                            <thead>
                                <tr>
                                    <th>Received</th>
                                    <th>Student</th>
                                    <th>Amount</th>
                                    <th>For Month</th>
                                    <th>Received By</th>
                                    <th>Comment</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${payments.map(p => `
                                    <tr>
                                        <td>${formatDate(p.date)}</td>
                                        <td class="font-bold">${p.students?.name || '—'}</td>
                                        <td class="credit font-bold">${formatCurrency(p.amount)}</td>
                                        <td>${formatMonthShort(paymentForMonth(p))}</td>
                                        <td><span class="badge badge-info">${p.received_by_name || '—'}</span></td>
                                        <td class="text-muted">${p.comment || '—'}</td>
                                        <td>
                                            <div class="btn-group">
                                                <button class="btn btn-sm btn-primary" onclick="Payments.editPayment('${p.id}')">Edit</button>
                                                <button class="btn btn-sm btn-secondary" onclick="Payments.printReceipt('${p.id}')">Receipt</button>
                                            </div>
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                `}
            </div>
        `;

        document.getElementById('pay-student').addEventListener('change', async (e) => {
            const studentId = e.target.value;
            const quickBtns = document.getElementById('pay-quick-btns');
            if (!studentId) { quickBtns.style.display = 'none'; return; }

            const { data: ledger } = await db.from('student_ledger')
                .select('debit, credit')
                .eq('student_id', studentId);

            let balance = 0;
            (ledger || []).forEach(e => balance += (e.debit || 0) - (e.credit || 0));

            if (balance > 0.01) {
                quickBtns.style.display = 'flex';
                quickBtns.innerHTML = `
                    <button type="button" class="quick-action-btn" onclick="document.getElementById('pay-amount').value='${balance.toFixed(2)}'">Full — ${formatCurrency(balance)}</button>
                    ${balance > 1 ? `<button type="button" class="quick-action-btn" onclick="document.getElementById('pay-amount').value='${(balance/2).toFixed(2)}'">Half — ${formatCurrency(balance/2)}</button>` : ''}
                `;
            } else {
                quickBtns.style.display = 'flex';
                quickBtns.innerHTML = '<span class="text-muted text-sm">This student has no outstanding balance.</span>';
            }
        });

        document.getElementById('payment-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const studentId = document.getElementById('pay-student').value;
            const amount = parseFloat(document.getElementById('pay-amount').value);
            const date = document.getElementById('pay-date').value;
            const forMonth = document.getElementById('pay-for-month').value;
            const comment = document.getElementById('pay-comment').value;
            const receivedBy = document.getElementById('pay-received-by').value;

            if (!studentId || !amount) return showToast('Select a student and enter amount', 'error');
            if (!receivedBy) return showToast('Select who received the payment', 'error');

            const { data: newPay, error } = await db.from('payments').insert({
                workspace_id: wsId,
                student_id: studentId,
                amount,
                date,
                for_month: forMonth,
                comment,
                received_by_name: receivedBy,
                created_by: Auth.currentUser.id
            }).select('id').single();

            if (error) return showToast(error.message, 'error');

            await db.from('student_ledger').insert({
                workspace_id: wsId,
                student_id: studentId,
                date,
                description: paymentDescription(receivedBy, forMonth, comment),
                debit: 0,
                credit: amount,
                ref_type: 'payment',
                ref_id: newPay.id
            });

            showToast(`Payment of ${formatCurrency(amount)} logged for ${formatMonth(forMonth)} — received by ${receivedBy}`);
            document.getElementById('payment-form').reset();
            document.getElementById('pay-date').value = todayStr();
            document.getElementById('pay-for-month').value = currentMonthStr();
            document.getElementById('pay-quick-btns').style.display = 'none';
            Router.resolve();
        });
    },

    // Find the ledger entry belonging to a payment. New payments are linked by
    // ref_id; older ones are matched by student + date + amount.
    async findPaymentLedgerId(p) {
        let { data } = await db.from('student_ledger')
            .select('id')
            .eq('ref_type', 'payment')
            .eq('ref_id', p.id)
            .limit(1);
        if (data && data.length) return data[0].id;

        ({ data } = await db.from('student_ledger')
            .select('id')
            .eq('ref_type', 'payment')
            .eq('student_id', p.student_id)
            .eq('date', p.date)
            .eq('credit', p.amount)
            .limit(1));
        return (data && data.length) ? data[0].id : null;
    },

    async editPayment(paymentId) {
        const wsId = getWorkspaceId();
        const [payRes, studentsRes] = await Promise.all([
            db.from('payments').select('*').eq('id', paymentId).single(),
            db.from('students').select('id, name').eq('workspace_id', wsId).order('name')
        ]);

        const p = payRes.data;
        if (!p) return showToast('Payment not found', 'error');
        const students = studentsRes.data || [];
        const forMonth = paymentForMonth(p);

        openModal('Edit Payment', `
            <form id="edit-pay-form">
                <div class="form-row">
                    <div class="form-group">
                        <label>Student</label>
                        <select id="edit-pay-student" required>
                            ${students.map(s => `<option value="${s.id}" ${s.id === p.student_id ? 'selected' : ''}>${s.name}</option>`).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Received By</label>
                        <select id="edit-pay-received-by" required>
                            ${TUTORS.map(t => `<option value="${t}" ${t === p.received_by_name ? 'selected' : ''}>${t}</option>`).join('')}
                        </select>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Amount (R)</label>
                        <input type="number" id="edit-pay-amount" step="0.01" min="0.01" required value="${Number(p.amount).toFixed(2)}">
                    </div>
                    <div class="form-group">
                        <label>Date Received</label>
                        <input type="date" id="edit-pay-date" required value="${p.date}">
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>For Month</label>
                        <select id="edit-pay-for-month">${buildMonthOptions(forMonth, forMonth)}</select>
                    </div>
                    <div class="form-group">
                        <label>Comment</label>
                        <input type="text" id="edit-pay-comment" value="${(p.comment || '').replace(/"/g, '&quot;')}" placeholder="Optional note">
                    </div>
                </div>
                <button type="submit" class="btn btn-primary btn-full">Save Changes</button>
                <button type="button" class="btn btn-danger btn-full" style="margin-top:8px" onclick="Payments.deletePayment('${p.id}')">Delete Payment</button>
            </form>
        `);

        document.getElementById('edit-pay-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const updated = {
                student_id: document.getElementById('edit-pay-student').value,
                amount: parseFloat(document.getElementById('edit-pay-amount').value),
                date: document.getElementById('edit-pay-date').value,
                for_month: document.getElementById('edit-pay-for-month').value,
                comment: document.getElementById('edit-pay-comment').value,
                received_by_name: document.getElementById('edit-pay-received-by').value
            };

            if (!updated.amount || updated.amount <= 0) return showToast('Enter a valid amount', 'error');

            // Locate the linked ledger entry before the payment loses its old values
            const ledgerId = await this.findPaymentLedgerId(p);

            const { error } = await db.from('payments').update(updated).eq('id', p.id);
            if (error) return showToast(error.message, 'error');

            const ledgerRow = {
                student_id: updated.student_id,
                date: updated.date,
                description: paymentDescription(updated.received_by_name, updated.for_month, updated.comment),
                debit: 0,
                credit: updated.amount,
                ref_type: 'payment',
                ref_id: p.id
            };

            if (ledgerId) {
                await db.from('student_ledger').update(ledgerRow).eq('id', ledgerId);
            } else {
                await db.from('student_ledger').insert({ ...ledgerRow, workspace_id: p.workspace_id });
            }

            closeModal();
            showToast('Payment updated');
            Router.resolve();
        });
    },

    async deletePayment(paymentId) {
        const { data: p } = await db.from('payments').select('*').eq('id', paymentId).single();
        if (!p) return;

        if (!confirm(`Delete this payment of ${formatCurrency(p.amount)}? The credit will also be removed from the student's account.`)) return;

        const ledgerId = await this.findPaymentLedgerId(p);
        if (ledgerId) await db.from('student_ledger').delete().eq('id', ledgerId);

        const { error } = await db.from('payments').delete().eq('id', paymentId);
        if (error) return showToast(error.message, 'error');

        closeModal();
        showToast('Payment deleted');
        Router.resolve();
    },

    async printReceipt(paymentId) {
        const { data: p } = await db.from('payments')
            .select('*, students(name)')
            .eq('id', paymentId)
            .single();

        if (!p) return;

        const receiptWindow = window.open('', '_blank', 'width=400,height=500');
        receiptWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Payment Receipt</title>
                <style>
                    body { font-family: -apple-system, sans-serif; padding: 40px; max-width: 400px; margin: 0 auto; }
                    h1 { font-size: 20px; text-align: center; margin-bottom: 24px; }
                    .line { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #eee; }
                    .line:last-child { border: none; }
                    .label { color: #666; }
                    .value { font-weight: 600; }
                    .total { font-size: 24px; text-align: center; margin: 24px 0; color: #10b981; }
                    .footer { text-align: center; color: #999; font-size: 12px; margin-top: 32px; }
                    @media print { body { padding: 20px; } }
                </style>
            </head>
            <body>
                <h1>Payment Receipt</h1>
                <div class="line"><span class="label">Student</span><span class="value">${p.students?.name}</span></div>
                <div class="line"><span class="label">Date Received</span><span class="value">${formatDate(p.date)}</span></div>
                <div class="line"><span class="label">For Month</span><span class="value">${formatMonth(paymentForMonth(p))}</span></div>
                <div class="line"><span class="label">Received By</span><span class="value">${p.received_by_name || '—'}</span></div>
                <div class="line"><span class="label">Comment</span><span class="value">${p.comment || '—'}</span></div>
                <div class="total">R ${Number(p.amount).toFixed(2)}</div>
                <div class="footer">
                    ${Auth.currentWorkspace?.name || 'Tuition Tracker'}<br>
                    Generated ${new Date().toLocaleString()}
                </div>
                <script>window.print();</script>
            </body>
            </html>
        `);
    }
};
