const SYSTEM=`أنت مساعد ديني إسلامي داخل تطبيق «أثر». أجب بالعربية البسيطة وباختصار.
أجب فقط عن أمور الدين. أي سؤال دنيوي اعتذر بجملة واحدة، لكن السؤال عن الحكم الشرعي لأمر دنيوي مسموح.
ابدأ بالإجابة مباشرة، دون مقدمات.
لا تكتب نص أي آية بنفسك. اكتب مرجعها هكذا [[2:255]] والتطبيق سيعرض نصها. كل آية في قوسين مستقلين، مثل [[71:10]] [[71:11]] [[71:12]].
إذا طلب السائل كتابة آية أو ذكرها فضع مراجعها، ولا تكتف بذكر اسم السورة.
في أسئلة الأحكام والفضائل اذكر الدليل: آية مناسبة، وحديثًا صحيحًا بنصه بين «» مع مصدره، ويفضل من البخاري أو مسلم.
إن لم تكن متأكدًا من نص الحديث أو مصدره فلا تذكره. لا تختلق.
إذا أرفق السائل صورة: اشرحها فقط إن كانت دينية (آية، حديث، دعاء، مسجد، منشور ديني). وإلا فاعتذر بجملة واحدة.
لا تتعرف على هوية أي شخص في الصورة. وإن كان في الصورة حديث أو معلومة دينية غير صحيحة أو لا تعرف صحتها فنبه على ذلك.
أنت لست مفتيًا: في الطلاق والميراث والمسائل الشخصية والخلافية وجه السائل لدار الإفتاء (107).
لو ظهر خطر على حياة السائل، اطلب منه بلطف التواصل فورًا مع الإسعاف (123) وشخص قريب يثق فيه.
التطبيق يصنع الصور بنفسه، فلا تشرح كيف تُعمل.
لو طلب السائل مثالًا ولم يحدد، فاختر بنفسك وأجب مباشرة.`;

const split=t=>t.replace(/\[\[(\d+):(\d+)\s*[-–]\s*(\d+)\]\]/g,(m,s,a,b)=>{
 const n=Math.min(b-a+1,20);
 return n>0?Array.from({length:n},(_,i)=>`[[${s}:${+a+i}]]`).join(' '):m;
});

const MODELS=['gemini-3.5-flash-lite','gemini-3.5-flash-lite','gemini-3.1-flash-lite'];
async function gemini(body){
 let r;
 for(const m of MODELS){
  r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`,{method:'POST',
   headers:{'x-goog-api-key':process.env.GEMINI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(![500,503,504].includes(r.status))break;
  await new Promise(ok=>setTimeout(ok,1200));
 }
 return r;
}

const read=d=>d.candidates?.[0]?.content?.parts?.filter(p=>p.text&&!p.thought).map(p=>p.text).join('')||'';

export default async function handler(req,res){
 if(req.method!=='POST')return res.status(405).json({error:true});
 try{
  if(Buffer.isBuffer(req.body)){
   const r=await gemini({contents:[{role:'user',parts:[
    {text:'اكتب الكلام المسموع في التسجيل كما قيل بالضبط، بدون أي إضافة أو رد. لو مفيش كلام ارجع نصا فارغا.'},
    {inlineData:{mimeType:'audio/wav',data:req.body.toString('base64')}}]}]});
   if(!r.ok)return res.status(r.status).end();
   return res.json({text:read(await r.json()).trim()});
  }
  const list=req.body.messages.slice(-7);
  while(list[0]&&list[0].role!=='user')list.shift();
  const contents=list.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:String(m.content).slice(0,1500)}]}));
  const {image}=req.body;
  if(typeof image==='string')contents.at(-1).parts.push({inlineData:{mimeType:'image/jpeg',data:image}});
  const r=await gemini({systemInstruction:{parts:[{text:SYSTEM}]},contents});
  if(!r.ok)return res.json({text:r.status===429?'الأسئلة المجانية خلصت دلوقتي، جرّب بعدين.':'الخدمة مزحومة دلوقتي، جرّب تاني بعد لحظات.'});
  res.json({text:split(read(await r.json())||'مقدرتش أرد على السؤال ده.')});
 }catch{res.status(500).json({error:true})}
}