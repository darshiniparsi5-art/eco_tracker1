// Form ID: electricityForm. Inputs use the API's electricity record fields.
// Optional status element: id="formMessage".
document.addEventListener("DOMContentLoaded",()=>{
 const form=document.getElementById("electricityForm");if(!form)return;
 form.addEventListener("submit",async e=>{e.preventDefault();try{
  const r=await fetch("/api/electricity",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.fromEntries(new FormData(form).entries()))});
  const d=await r.json();if(r.status===401)return location.href="login.html";if(!r.ok)throw Error(d.message||"Could not save record.");
  const m=document.getElementById("formMessage");if(m)m.textContent="Record saved successfully.";else alert("Record saved successfully.");form.reset();
 }catch(x){const m=document.getElementById("formMessage");if(m)m.textContent=x.message;else alert(x.message)}});
});