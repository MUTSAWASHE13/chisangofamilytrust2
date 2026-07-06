import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { getFirestore, doc, getDoc, updateDoc, collection, addDoc, getDocs, query, where, orderBy, deleteDoc } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAEuyHf1ZjEY7aoX9XldR2AkaeDL2gQHcg",
  authDomain: "chisangotrust.firebaseapp.com",
  projectId: "chisangotrust",
  storageBucket: "chisangotrust.firebasestorage.app",
  messagingSenderId: "320179946264",
  appId: "1:320179946264:web:53a5bff3407a9cd3c1146d"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const loginSection = document.getElementById('login-section');
const adminDashboard = document.getElementById('admin-dashboard');
const adminInfo = document.getElementById('admin-info');
const adminName = document.getElementById('admin-name');
const adminLoginForm = document.getElementById('admin-login-form');
const errorMsg = document.getElementById('admin-login-error');

let activeAdminEmail = "";
let activeAdminTitle = "Admin";

adminLoginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  errorMsg.textContent = "Verifying access...";
  signInWithEmailAndPassword(auth, document.getElementById('admin-email').value, document.getElementById('admin-password').value)
    .catch(() => errorMsg.textContent = "Invalid credentials.");
});

document.getElementById('admin-logout-btn').addEventListener('click', () => signOut(auth));

onAuthStateChanged(auth, async (user) => {
  if (user) {
    try {
      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        if (data.role === 'Admin' || data.role === 'admin') {
          activeAdminEmail = user.email;
          activeAdminTitle = data.title || "Admin"; 
          
          loginSection.classList.add('hidden');
          adminDashboard.classList.remove('hidden');
          adminInfo.classList.remove('hidden');
          adminName.textContent = `${activeAdminTitle}: ${user.email}`;
          
          loadAdminLedger();
          loadAdminVault();
          return;
        }
      }
      errorMsg.textContent = "Access Denied: You are not a registered Trustee.";
      signOut(auth);
    } catch (err) {
      errorMsg.textContent = "Error reading database permissions.";
      signOut(auth);
    }
  } else {
    loginSection.classList.remove('hidden');
    adminDashboard.classList.add('hidden');
    adminInfo.classList.add('hidden');
  }
});

// 1. ADD TRANSACTION
const txForm = document.getElementById('transaction-form');
const submitBtn = document.getElementById('submit-btn');

txForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const msgEl = document.getElementById('form-msg');
  msgEl.textContent = "Processing...";
  submitBtn.disabled = true;

  try {
    const txData = {
      member: document.getElementById('tx-uid').value.trim(),
      ecNumber: document.getElementById('tx-ec').value.trim() || "no ec.number",
      fund: document.getElementById('tx-fund').value,
      amount: parseFloat(document.getElementById('tx-amount').value),
      type: document.getElementById('tx-type').value,
      date: document.getElementById('tx-date').value,
      reference: document.getElementById('tx-ref').value.trim() || "no reference",
      proofOfPaymentUrl: document.getElementById('tx-link').value.trim() || "no proof of payment",
      recordedBy: activeAdminEmail,
      adminTitle: activeAdminTitle,
      timestamp: new Date().toISOString()
    };

    await addDoc(collection(db, "transactions"), txData);
    msgEl.textContent = "Transaction securely saved.";
    msgEl.style.color = "#18bc9c";
    txForm.reset();
    loadAdminLedger();
  } catch (error) {
    msgEl.textContent = "Error saving to database.";
    msgEl.style.color = "#e74c3c";
  } finally {
    submitBtn.disabled = false;
  }
});

// 2. PROMOTE ADMIN
document.getElementById('promote-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msgEl = document.getElementById('promote-msg');
  msgEl.textContent = "Searching...";
  msgEl.style.color = "#333";

  const email = document.getElementById('promote-email').value.trim();
  const title = document.getElementById('promote-title').value;

  try {
    const q = query(collection(db, "users"), where("email", "==", email));
    const snap = await getDocs(q);

    if (snap.empty) {
      msgEl.textContent = "Error: Member must log in at least once first.";
      msgEl.style.color = "#e74c3c";
    } else {
      await updateDoc(snap.docs[0].ref, { role: 'Admin', title: title });
      msgEl.textContent = `Success: ${email} is now a(n) ${title}.`;
      msgEl.style.color = "#18bc9c";
      document.getElementById('promote-form').reset();
    }
  } catch (error) {
    msgEl.textContent = "Database error. Check rules.";
    msgEl.style.color = "#e74c3c";
  }
});

// 3. ADD TO VAULT
const vaultForm = document.getElementById('vault-form');
const vaultSubmitBtn = document.getElementById('vault-submit-btn');

vaultForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const msgEl = document.getElementById('vault-msg');
  msgEl.textContent = "Saving link to vault...";
  msgEl.style.color = "#333";
  vaultSubmitBtn.disabled = true;
  
  try {
    const docData = {
      title: document.getElementById('vault-title').value.trim(),
      url: document.getElementById('vault-link').value.trim(),
      uploadedBy: activeAdminEmail,
      date: new Date().toISOString().split('T')[0],
      timestamp: new Date().toISOString()
    };

    await addDoc(collection(db, "documents"), docData);
    msgEl.textContent = "Document linked in Vault.";
    msgEl.style.color = "#18bc9c";
    vaultForm.reset();
    loadAdminVault();
  } catch (error) {
    msgEl.textContent = "Error saving to database.";
    msgEl.style.color = "#e74c3c";
  } finally {
    vaultSubmitBtn.disabled = false;
  }
});

// 4. LOAD TABLES
async function loadAdminLedger() {
  const txQuery = query(collection(db, "transactions"), orderBy("date", "desc"));
  const txSnap = await getDocs(txQuery);
  const ledgerBody = document.getElementById('admin-ledger-body');
  ledgerBody.innerHTML = '';

  txSnap.forEach(docSnap => {
    const tx = docSnap.data();
    const amtHtml = tx.type === "Deposit" ? `<span class="text-green">+$${tx.amount}</span>` : `<span class="text-red">-$${tx.amount}</span>`;
    
    ledgerBody.innerHTML += `
      <tr>
        <td>${tx.date}</td>
        <td>${tx.member}</td>
        <td>${tx.fund}</td>
        <td>${amtHtml}</td>
        <td><button class="btn btn-danger btn-small delete-tx-btn" data-id="${docSnap.id}">Delete Record</button></td>
      </tr>
    `;
  });
}

async function loadAdminVault() {
  const docQuery = query(collection(db, "documents"), orderBy("date", "desc"));
  const docSnap = await getDocs(docQuery);
  const vaultBody = document.getElementById('admin-vault-body');
  vaultBody.innerHTML = '';

  docSnap.forEach(docSnap => {
    const data = docSnap.data();
    vaultBody.innerHTML += `
      <tr>
        <td>${data.date}</td>
        <td><strong>${data.title}</strong></td>
        <td>${data.uploadedBy}</td>
        <td><button class="btn btn-danger btn-small delete-vault-btn" data-id="${docSnap.id}">Remove Link</button></td>
      </tr>
    `;
  });
}

// 5. DELETION EVENT DELEGATION
document.addEventListener('click', async (e) => {
  if (e.target.classList.contains('delete-tx-btn')) {
    if (confirm("WARNING: Permanently delete this transaction record?")) {
      const txId = e.target.getAttribute('data-id');
      try {
        await deleteDoc(doc(db, "transactions", txId));
        loadAdminLedger();
      } catch (error) {
        alert("Error deleting transaction.");
      }
    }
  }

  if (e.target.classList.contains('delete-vault-btn')) {
    if (confirm("WARNING: Remove this document link from the vault?")) {
      const docId = e.target.getAttribute('data-id');
      try {
        await deleteDoc(doc(db, "documents", docId));
        loadAdminVault();
      } catch (error) {
        alert("Error deleting document.");
      }
    }
  }
});