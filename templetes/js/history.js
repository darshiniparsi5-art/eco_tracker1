document.addEventListener("DOMContentLoaded",async()=>{const body=document.getElementById("historyBody");try{
 const r=await fetch("/api/history");if(r.status===401)return location.href="login.html";const d=await r.json();if(!r.ok)throw Error(d.message);if(!body)return;body.replaceChildren();
 if(!d.records?.length){const row=body.insertRow();row.insertCell().textContent="No records found.";return}
 d.records.forEach(x=>{const row=body.insertRow();[x.Category,x.Details,x.Value,x.Record_Date?new Date(`${x.Record_Date}T00:00:00`).toLocaleDateString():""].forEach(v=>row.insertCell().textContent=v??"")});
 }catch(e){const m=document.getElementById("historyMessage");if(m)m.textContent=e.message;else console.error(e)}});