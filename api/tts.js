export default async function handler(req,res){
 if(req.method!=='POST')return res.status(405).end();
 try{
  const text=String(req.body.text||'').slice(0,600);
  if(!text)return res.status(400).end();
  const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent',{method:'POST',
   headers:{'x-goog-api-key':process.env.GEMINI_API_KEY,'Content-Type':'application/json'},
   body:JSON.stringify({contents:[{role:'user',parts:[{text}]}],
    generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{voice:'Charon'}}}})});
  if(!r.ok)return res.status(r.status).end();
  const d=await r.json();
  const a=d.candidates?.[0]?.content?.parts?.find(p=>p.inlineData)?.inlineData;
  if(!a)return res.status(502).end();
  res.setHeader('Content-Type','audio/wav');
  res.send(Buffer.from(a.data,'base64'));
 }catch{res.status(500).end()}
}