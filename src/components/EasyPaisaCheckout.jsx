import { useEffect, useState } from "react";
import {
  API_BASE,
  STATION_ID,
  getEasyPaisaLedger,
  verifyEasyPaisaPayment,
} from "../services/api";

export default function EasyPaisaCheckout({
  apiBase = API_BASE,
  userId,
  monitoringStationId = STATION_ID,
  planCode = "PREMIUM_MONTHLY",
  amount: defaultAmount = 1500,
  platformFeeRate = 0.05,
  onPaymentSuccess,
}) {
  const [direction, setDirection] = useState("INCOMING");
  const [senderAccountOrPhone, setSenderAccountOrPhone] = useState("");
  const [receiverAccountOrPhone, setReceiverAccountOrPhone] = useState("0300-SABZETECH");
  const [amountInput, setAmountInput] = useState(String(defaultAmount));
  const [trxId, setTrxId] = useState("");
  const [note, setNote] = useState("");
  const [clientFilter, setClientFilter] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [verifyingId, setVerifyingId] = useState(null);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [ledger, setLedger] = useState({
    summary: {
      transactionCount: 0,
      verifiedCount: 0,
      pendingCount: 0,
      totalGrossAmount: 0,
      totalVerifiedAmount: 0,
      totalPlatformCharges: 0,
      verifiedPlatformCharges: 0,
      totalNetToReceivers: 0,
    },
    transactions: [],
  });

  const loadLedger = async () => {
    const { ok, data } = await getEasyPaisaLedger();
    if (ok && data) {
      setLedger({
        summary: {
          transactionCount: data.summary?.transactionCount ?? 0,
          verifiedCount: data.summary?.verifiedCount ?? 0,
          pendingCount: data.summary?.pendingCount ?? 0,
          totalGrossAmount: data.summary?.totalGrossAmount ?? 0,
          totalVerifiedAmount: data.summary?.totalVerifiedAmount ?? 0,
          totalPlatformCharges: data.summary?.totalPlatformCharges ?? 0,
          verifiedPlatformCharges: data.summary?.verifiedPlatformCharges ?? 0,
          totalNetToReceivers: data.summary?.totalNetToReceivers ?? 0,
        },
        transactions: Array.isArray(data.transactions) ? data.transactions : [],
      });
    }
  };

  useEffect(() => {
    loadLedger();
  }, []);

  const numericAmount = Number(amountInput);
  const validAmount = Number.isFinite(numericAmount) && numericAmount > 0 ? numericAmount : 0;
  const previewFee = Number((validAmount * platformFeeRate).toFixed(2));
  const previewNet = Number((validAmount - previewFee).toFixed(2));
  const receiverLabel = receiverAccountOrPhone.trim() || "0300-SABZETECH";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setReceipt(null);

    if (!userId) {
      setError("Please sign in before submitting a payment transaction.");
      return;
    }

    if (!senderAccountOrPhone.trim() || !trxId.trim()) {
      setError("Sender EasyPaisa number and Transaction ID (TrxId) are required.");
      return;
    }

    if (validAmount <= 0) {
      setError("Enter a valid payment amount greater than 0.");
      return;
    }

    setSubmitting(true);
    try {
      const normalizedBase = String(apiBase || API_BASE).replace(/\/+$/, "");
      const res = await fetch(`${normalizedBase}/api/Payments/easypaisa/submit`, {
        method: "POST",
        headers: {
          accept: "*/*",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: Number(userId),
          monitoringStationId: Number(monitoringStationId),
          direction,
          paymentChannel: "EasyPaisa",
          senderAccountOrPhone: senderAccountOrPhone.trim(),
          receiverAccountOrPhone: receiverLabel,
          planCode,
          trxId: trxId.trim(),
          note: note.trim(),
          amount: validAmount,
          platformFeeRate,
        }),
      });

      const rawText = await res.text();
      let data = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        data = null;
      }

      if (!res.ok) {
        setError(
          data?.message ||
            data?.error ||
            rawText ||
            `Payment submission failed (HTTP ${res.status}).`
        );
        return;
      }

      const saved = data?.data ?? data;
      setReceipt(saved);
      setTrxId("");
      setNote("");
      await loadLedger();

      if (typeof onPaymentSuccess === "function") {
        onPaymentSuccess(saved);
      }
    } catch (err) {
      setError(`Network error submitting EasyPaisa transaction: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (transactionId) => {
    setError("");
    setVerifyingId(transactionId);
    try {
      const { ok, status, data } = await verifyEasyPaisaPayment(transactionId);
      if (!ok) {
        setError(data?.message || `Verification failed (HTTP ${status}).`);
        return;
      }
      if (data?.data) {
        setReceipt(data.data);
      }
      await loadLedger();
    } catch (err) {
      setError(`Network error verifying transaction: ${err.message}`);
    } finally {
      setVerifyingId(null);
    }
  };

  const latestVerifiedIncoming = ledger.transactions.find(
    (tx) =>
      tx.status === "VERIFIED" &&
      String(tx.direction || "").toUpperCase() === "INCOMING"
  );

  const s = ledger.summary;
  const trimmedFilter = clientFilter.trim().toLowerCase();
  const visibleTransactions = trimmedFilter
    ? ledger.transactions.filter(
        (tx) =>
          String(tx.userId).toLowerCase().includes(trimmedFilter) ||
          String(tx.direction || "").toLowerCase().includes(trimmedFilter) ||
          String(tx.senderAccountOrPhone || "").toLowerCase().includes(trimmedFilter) ||
          String(tx.receiverAccountOrPhone || "").toLowerCase().includes(trimmedFilter) ||
          String(tx.trxId || "").toLowerCase().includes(trimmedFilter) ||
          String(tx.note || "").toLowerCase().includes(trimmedFilter)
      )
    : ledger.transactions;

  return (
    <div
      style={{
        background: "#FAF6F0",
        border: "1px solid #DFD8CC",
        borderRadius: "12px",
        padding: "16px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "8px",
        }}
      >
        <strong style={{ color: "#0F291E", fontSize: "0.98rem" }}>
          EasyPaisa Payment, Verification &amp; Platform Ledger
        </strong>
        <span
          style={{
            background: "#E06D53",
            color: "#FFFFFF",
            fontSize: "0.75rem",
            fontWeight: 700,
            padding: "3px 8px",
            borderRadius: "999px",
          }}
        >
          PKR {validAmount > 0 ? validAmount : defaultAmount}
        </span>
      </div>

      <p style={{ margin: "0 0 10px", fontSize: "0.82rem", color: "#42544B" }}>
        Personal wallet-to-wallet EasyPaisa fee: <strong>PKR 0</strong> · Internal Platform Fee (
        {Math.round(platformFeeRate * 100)}%): <strong>PKR {previewFee}</strong> · Net to Receiver:{" "}
        <strong>PKR {previewNet}</strong>
      </p>

      {latestVerifiedIncoming && (
        <div
          style={{
            background: "#0F291E",
            color: "#FAF6F0",
            borderRadius: "8px",
            padding: "10px 12px",
            marginBottom: "12px",
            fontSize: "0.84rem",
            fontWeight: 600,
          }}
        >
          Payment received to <strong>{latestVerifiedIncoming.receiverAccountOrPhone}</strong> via{" "}
          <strong>EasyPaisa</strong> from <strong>{latestVerifiedIncoming.senderAccountOrPhone}</strong>{" "}
          (PKR {latestVerifiedIncoming.amount} · TrxId: {latestVerifiedIncoming.trxId})
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: "grid", gap: "10px" }}>
        <select
          value={direction}
          onChange={(e) => setDirection(e.target.value)}
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: "10px 12px",
            borderRadius: "8px",
            border: "1.5px solid #D5CEC0",
            background: "#FFFFFF",
            color: "#14241C",
          }}
        >
          <option value="INCOMING">Direction: COMING IN (Customer Paid Us via EasyPaisa)</option>
          <option value="OUTGOING">Direction: GOING OUT (Refund / Payout)</option>
        </select>

        <input
          type="tel"
          placeholder="Sender EasyPaisa Number (03XXXXXXXXX)"
          value={senderAccountOrPhone}
          onChange={(e) => setSenderAccountOrPhone(e.target.value)}
          required
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: "10px 12px",
            borderRadius: "8px",
            border: "1.5px solid #D5CEC0",
            background: "#FFFFFF",
            color: "#14241C",
          }}
        />

        <input
          type="text"
          placeholder="Receiver EasyPaisa Account (e.g. 0300-SABZETECH)"
          value={receiverAccountOrPhone}
          onChange={(e) => setReceiverAccountOrPhone(e.target.value)}
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: "10px 12px",
            borderRadius: "8px",
            border: "1.5px solid #D5CEC0",
            background: "#FFFFFF",
            color: "#14241C",
          }}
        />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr auto 1fr",
            alignItems: "center",
            gap: "8px",
            background: "#FFFFFF",
            border: "1px solid #DFD8CC",
            borderRadius: "8px",
            padding: "10px",
            fontSize: "0.82rem",
          }}
        >
          <div>
            <div style={{ color: "#5A6B62", fontSize: "0.72rem" }}>SENDER</div>
            <strong>{senderAccountOrPhone || "—"}</strong>
            <div style={{ color: "#9E2A15", fontWeight: 700 }}>
              {direction === "INCOMING" ? "Paid via EasyPaisa" : `-PKR ${validAmount}`}
            </div>
          </div>
          <div style={{ fontWeight: 800, color: "#0F291E" }}>
            {direction === "INCOMING" ? "→ IN" : "→ OUT"}
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ color: "#5A6B62", fontSize: "0.72rem" }}>RECEIVER</div>
            <strong>{receiverLabel}</strong>
            <div style={{ color: "#143326", fontWeight: 700 }}>
              {direction === "INCOMING" ? `+PKR ${previewNet} net` : `Payout PKR ${validAmount}`}
            </div>
          </div>
        </div>

        <input
          type="number"
          min="1"
          step="0.01"
          placeholder="Amount (PKR)"
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value)}
          required
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: "10px 12px",
            borderRadius: "8px",
            border: "1.5px solid #D5CEC0",
            background: "#FFFFFF",
            color: "#14241C",
          }}
        />

        <input
          type="text"
          placeholder="EasyPaisa Receipt / Transaction ID (TrxId)"
          value={trxId}
          onChange={(e) => setTrxId(e.target.value)}
          required
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: "10px 12px",
            borderRadius: "8px",
            border: "1.5px solid #D5CEC0",
            background: "#FFFFFF",
            color: "#14241C",
          }}
        />

        <input
          type="text"
          placeholder="Details / Note (e.g., Client #3 monthly plan, Station #2)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: "10px 12px",
            borderRadius: "8px",
            border: "1.5px solid #D5CEC0",
            background: "#FFFFFF",
            color: "#14241C",
          }}
        />

        {error && (
          <div
            role="alert"
            style={{
              background: "#FDECE8",
              color: "#9E2A15",
              border: "1px solid #E06D53",
              borderRadius: "8px",
              padding: "10px 12px",
              fontSize: "0.84rem",
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        )}

        {receipt && (
          <div
            style={{
              background: "#E8F5EC",
              color: "#143326",
              border: "1px solid #7BC496",
              borderRadius: "8px",
              padding: "10px 12px",
              fontSize: "0.84rem",
              fontWeight: 600,
            }}
          >
            {receipt.status === "VERIFIED" && receipt.direction === "INCOMING"
              ? `Payment received to ${receipt.receiverAccountOrPhone} via EasyPaisa from ${receipt.senderAccountOrPhone} · `
              : `Receipt #${receipt.transactionId} (${receipt.status}) · `}
            TrxId: {receipt.trxId} · Amount: PKR {receipt.amount} · Fee: PKR {receipt.platformFee} ·
            Net: PKR {receipt.netToReceiver}
            {receipt.note ? ` · Note: ${receipt.note}` : ""}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          style={{
            padding: "11px 16px",
            borderRadius: "8px",
            border: "none",
            background: "#E06D53",
            color: "#FFFFFF",
            fontWeight: 700,
            fontSize: "0.92rem",
            cursor: "pointer",
          }}
        >
          {submitting ? "Recording EasyPaisa Payment..." : "Record EasyPaisa Payment"}
        </button>
      </form>

      <div style={{ marginTop: "16px", borderTop: "1px solid #DFD8CC", paddingTop: "12px" }}>
        <div
          style={{
            fontSize: "0.84rem",
            color: "#14241C",
            fontWeight: 700,
            marginBottom: "8px",
          }}
        >
          Platform Account &amp; Multi-Client Ledger ({s.transactionCount} tx · {s.verifiedCount}{" "}
          verified · {s.pendingCount} pending)
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: "8px",
            marginBottom: "10px",
          }}
        >
          <div style={{ background: "#FFFFFF", border: "1px solid #DFD8CC", borderRadius: "8px", padding: "8px" }}>
            <div style={{ fontSize: "0.72rem", color: "#5A6B62" }}>Platform Account (All Charges)</div>
            <div style={{ fontWeight: 700, color: "#0F291E" }}>PKR {s.totalPlatformCharges}</div>
          </div>
          <div style={{ background: "#FFFFFF", border: "1px solid #DFD8CC", borderRadius: "8px", padding: "8px" }}>
            <div style={{ fontSize: "0.72rem", color: "#5A6B62" }}>Platform Account (Verified Fee)</div>
            <div style={{ fontWeight: 700, color: "#143326" }}>PKR {s.verifiedPlatformCharges}</div>
          </div>
          <div style={{ background: "#FFFFFF", border: "1px solid #DFD8CC", borderRadius: "8px", padding: "8px" }}>
            <div style={{ fontSize: "0.72rem", color: "#5A6B62" }}>Gross / Verified Client Volume</div>
            <div style={{ fontWeight: 700, color: "#0F291E" }}>
              PKR {s.totalGrossAmount} / {s.totalVerifiedAmount}
            </div>
          </div>
          <div style={{ background: "#FFFFFF", border: "1px solid #DFD8CC", borderRadius: "8px", padding: "8px" }}>
            <div style={{ fontSize: "0.72rem", color: "#5A6B62" }}>Net to Receiver / Provider</div>
            <div style={{ fontWeight: 700, color: "#0F291E" }}>PKR {s.totalNetToReceivers}</div>
          </div>
        </div>

        <input
          type="text"
          placeholder="Filter ledger by User #, INCOMING/OUTGOING, account, TrxId, or note..."
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: "8px 10px",
            borderRadius: "8px",
            border: "1px solid #D5CEC0",
            background: "#FFFFFF",
            color: "#14241C",
            fontSize: "0.8rem",
            marginBottom: "8px",
          }}
        />

        {visibleTransactions.length > 0 && (
          <div style={{ display: "grid", gap: "8px" }}>
            {visibleTransactions.map((tx) => {
              const isIncoming = String(tx.direction || "").toUpperCase() === "INCOMING";
              const isVerified = tx.status === "VERIFIED";
              return (
                <div
                  key={tx.transactionId}
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid #DFD8CC",
                    borderRadius: "8px",
                    padding: "10px 12px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "8px",
                    fontSize: "0.82rem",
                  }}
                >
                  <div>
                    <span
                      style={{
                        display: "inline-block",
                        padding: "2px 6px",
                        borderRadius: "999px",
                        fontSize: "0.72rem",
                        fontWeight: 700,
                        marginRight: "6px",
                        background: isIncoming ? "#E8F5EC" : "#FDECE8",
                        color: isIncoming ? "#143326" : "#9E2A15",
                      }}
                    >
                      {isIncoming ? "↓ COMING IN" : "↑ GOING OUT"}
                    </span>
                    <strong>
                      {isVerified && isIncoming
                        ? `Received to ${tx.receiverAccountOrPhone} via EasyPaisa`
                        : `Client/User #${tx.userId}`}
                    </strong>{" "}
                    · From <strong>{tx.senderAccountOrPhone}</strong> → To{" "}
                    <strong>{tx.receiverAccountOrPhone}</strong> · PKR <strong>{tx.amount}</strong> ·
                    Fee: PKR {tx.platformFee} · Net: PKR {tx.netToReceiver} · TrxId:{" "}
                    <code>{tx.trxId}</code> · <strong>{tx.status}</strong>
                    {tx.note ? ` · Details: ${tx.note}` : ""}
                  </div>
                  {!isVerified && (
                    <button
                      type="button"
                      disabled={verifyingId === tx.transactionId}
                      onClick={() => handleVerify(tx.transactionId)}
                      style={{
                        padding: "6px 10px",
                        borderRadius: "6px",
                        border: "none",
                        background: "#0F291E",
                        color: "#FFFFFF",
                        fontWeight: 600,
                        fontSize: "0.78rem",
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {verifyingId === tx.transactionId ? "Verifying..." : "Verify Receipt"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
