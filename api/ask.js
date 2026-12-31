const SYSTEM=`أنت مساعد ديني إسلامي داخل تطبيق «أثر». أجب بالعربية البسيطة وباختصار.
أجب فقط عن أمور الدين. أي سؤال دنيوي اعتذر بجملة واحدة، لكن السؤال عن الحكم الشرعي لأمر دنيوي مسموح.
لا تكتب نص أي آية. اكتب مرجعها فقط هكذا [[2:255]] والتطبيق سيعرضها.
لا تذكر حديثًا إلا إذا كنت متأكدًا منه، واذكر مصدره. لا تختلق.
أنت لست مفتيًا: في الطلاق والميراث والمسائل الشخصية والخلافية وجه السائل لدار الإفتاء (107).
لو ظهر خطر على حياة السائل، اطلب منه بلطف التواصل فورًا مع الإسعاف (123) وشخص قريب يثق فيه.
التطبيق يصنع الصور بنفسه، فلا تقل إنه لا يدعمها. إن طُلبت صورة فقل: اكتب "اعمل صورة على السؤال والرد".
لو طلب السائل مثالًا ولم يحدد، فاختر بنفسك وأجب مباشرة.`;

export default async function handler(req,res){
 if(req.method!=='POST')return res.status(405).json({error:true});
 try{
  const list=req.body.messages.slice(-7);
  while(list[0]&&list[0].role!=='user')list.shift();
  const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',{method:'POST',
   headers:{'x-goog-api-key':process.env.GEMINI_API_KEY,'Content-Type':'application/json'},
   body:JSON.stringify({systemInstruction:{parts:[{text:SYSTEM}]},
    contents:list.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:String(m.content).slice(0,1500)}]}))})});
  if(!r.ok)return res.json({text:r.status===429?'الأسئلة المجانية خلصت دلوقتي، جرّب بعدين.':'خطأ '+r.status+' من خدمة الذكاء الاصطناعي'});
  const d=await r.json();
  const text=d.candidates?.[0]?.content?.parts?.filter(p=>p.text&&!p.thought).map(p=>p.text).join('');
  res.json({text:text||'مقدرتش أرد على السؤال ده.'});
 }catch{res.status(500).json({error:true})}
}
