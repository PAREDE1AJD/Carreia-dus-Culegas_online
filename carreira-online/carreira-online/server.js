// Servidor da Carreira dus Culegas: entrega o jogo e repassa o estado entre os jogadores de cada sala.
const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const html=fs.readFileSync(path.join(__dirname,'public','index.html'));
const srv=http.createServer((req,res)=>{
  if(req.url==='/healthz'){res.end('ok');return}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html);
});
const wss=new WebSocketServer({server:srv,path:'/ws',maxPayload:16384});
const rooms=new Map();let nid=0;
wss.on('connection',(ws,req)=>{
  const code=(new URL(req.url,'http://x').searchParams.get('room')||'sala1').slice(0,40)||'sala1';
  let room=rooms.get(code);if(!room)rooms.set(code,room=new Map());
  if(room.size>=12){ws.send(JSON.stringify({t:'full'}));ws.close();return}
  const id='p'+(++nid).toString(36)+Math.random().toString(36).slice(2,6);
  const me={ws,st:{}};if(!room.size)room.hostId=id;room.set(id,me);
  const all={};room.forEach((v,k)=>{all[k]=v.st});
  ws.send(JSON.stringify({t:'hello',id,all,h:room.hostId}));
  const bc=(m,except)=>{const s=JSON.stringify(m);room.forEach((v,k)=>{if(k!==except&&v.ws.readyState===1)v.ws.send(s)})};
  ws.on('message',raw=>{
    let m;try{m=JSON.parse(raw)}catch(e){return}
    if(!m||m.t!=='p'||typeof m.d!=='object'||!m.d)return;
    for(const k in m.d){if(m.d[k]===null)delete me.st[k];else me.st[k]=m.d[k]}
    bc({t:'p',id,d:m.d},id);
  });
  ws.on('close',()=>{room.delete(id);if(room.hostId===id){room.hostId=room.keys().next().value;if(room.hostId)bc({t:'h',id:room.hostId})}bc({t:'l',id});if(!room.size)rooms.delete(code)});
});
setInterval(()=>wss.clients.forEach(c=>c.ping()),25000);
srv.listen(process.env.PORT||3000,()=>console.log('Rodando na porta',process.env.PORT||3000));
