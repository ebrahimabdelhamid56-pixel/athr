export default async function handler(req,res){
 if(req.method!=='POST')return res.status(405).end();
 try{
  if(!req.body?.length)return res.status(400).end();
  const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',{method:'POST',
   headers:{'x-goog-api-key':process.env.GEMINI_API_KEY,'Content-Type':'application/json'},
   body:JSON.stringify({contents:[{role:'user',parts:[
    {text:'اكتب الكلام المسموع في التسجيل كما قيل بالضبط، بدون أي إضافة أو رد. لو مفيش كلام ارجع نصا فارغا.'},
    {inlineData:{mimeType:'audio/wav',data:Buffer.from(req.body).toString('base64')}}]}]})});
  if(!r.ok)return res.status(r.status).end();
  const d=await r.json();
  const text=d.candidates?.[0]?.content?.parts?.filter(p=>p.text&&!p.thought).map(p=>p.text).join('')||'';
  res.json({text:text.trim()});
 }catch{res.status(500).end()}
}