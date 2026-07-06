import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, collection, getDocs, query, orderBy } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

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
const dashboardSection = document.getElementById('dashboard-section');
const userInfo = document.getElementById('user-info');
const userName = document.getElementById('user-name');
const loginForm = document.getElementById('login-form');
const errorMsg = document.getElementById('login-error');

function getAdminBadge(title) {
  const t = title ? title.toLowerCase() : "";
  if (t.includes("chair")) return `<span class="badge bg-chairperson">Chairperson</span>`;
  if (t.includes("treasurer")) return `<span class="badge bg-treasurer">Treasurer</span>`;
  if (t.includes("secretary")) return `<span class="badge bg-secretary">Secretary</span>`;
  return `<span class="badge bg-admin">${title || "Admin"}</span>`;
}

loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  errorMsg.textContent = "Authenticating...";
  signInWithEmailAndPassword(auth, document.getElementById('login-email').value, document.getElementById('login-password').value)
    .catch(() => errorMsg.textContent = "Invalid credentials. Please try again.");
});

document.getElementById('logout-btn').addEventListener('click', () => signOut(auth));

onAuthStateChanged(auth, async (user) => {
  if (user) {
    // Auto-Register user in database if they don't exist yet
    try {
      const userRef = doc(db, "users", user.uid);
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) {
        await setDoc(userRef, { email: user.email, role: 'Member', title: 'Member' });
      }
    } catch (e) { console.error("Profile check failed"); }

    loginSection.classList.add('hidden');
    dashboardSection.classList.remove('hidden');
    userInfo.classList.remove('hidden');
    userName.textContent = user.email;
    loadDashboardData();
  } else {
    loginSection.classList.remove('hidden');
    dashboardSection.classList.add('hidden');
    userInfo.classList.add('hidden');
  }
});

async function loadDashboardData() {
  try {
    const txQuery = query(collection(db, "transactions"), orderBy("date", "desc"));
    const txSnap = await getDocs(txQuery);
    
    let totals = { "Emergency": { in: 0, out: 0 }, "Education": { in: 0, out: 0 }, "Investment": { in: 0, out: 0 }};
    const ledgerBody = document.getElementById('ledger-body');
    ledgerBody.innerHTML = '';

    txSnap.forEach(doc => {
      const tx = doc.data();
      
      if(totals[tx.fund]) {
        if(tx.type === "Deposit") totals[tx.fund].in += tx.amount;
        if(tx.type === "Withdrawal") totals[tx.fund].out += tx.amount;
      }

      const amtHtml = tx.type === "Deposit" ? `<span class="text-green">+$${tx.amount}</span>` : `<span class="text-red">-$${tx.amount}</span>`;
      const fileHtml = tx.proofOfPaymentUrl !== "no proof of payment" ? `<a href="${tx.proofOfPaymentUrl}" target="_blank" class="btn btn-small" style="background-color: #3498db;">View File</a>` : `<em>None</em>`;

      ledgerBody.innerHTML += `
        <tr>
          <td>${tx.date}</td>
          <td><strong>${tx.member}</strong><br><small>EC: ${tx.ecNumber || 'no ec.number'}</small><br><small>Ref: ${tx.reference}</small></td>
          <td>${tx.fund}</td>
          <td>${amtHtml}</td>
          <td>${getAdminBadge(tx.adminTitle)} <br><small>${tx.recordedBy}</small></td>
          <td>${fileHtml}</td>
        </tr>
      `;
    });

    const fundsList = document.getElementById('funds-list');
    fundsList.innerHTML = '';
    for (const [fundName, data] of Object.entries(totals)) {
      const currentBalance = data.in - data.out;
      fundsList.innerHTML += `
        <div style="margin-bottom: 15px;">
          <h4 style="margin: 0 0 5px 0;">${fundName} Pot</h4>
          <div class="finance-stats"><span>Deposited:</span> <span class="text-green">$${data.in}</span></div>
          <div class="finance-stats"><span>Used:</span> <span class="text-red">$${data.out}</span></div>
          <div class="finance-stats" style="border:none;"><span>Balance:</span> <span class="text-blue">$${currentBalance}</span></div>
        </div>
      `;
    }
  } catch (error) { console.error("Data load failed.", error); }
}