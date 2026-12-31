// The study and the playable game share the same portrait composition and glass geometry.
(() => {
  'use strict';
  const root = document.currentScript.src || document.baseURI;
  async function image(path) {
    const img = new Image();
    img.src = new URL(path,root).href;
    await img.decode();
    return img;
  }
  let pending;
  function load(atlas) {
    if (!pending) pending = Promise.all([
      image('../../docs/game_design/fg_entry_transition/city-gate-night-handcart.webp'),
      image('../../docs/game_design/fg_entry_transition/city-gate-fg-ui.webp'),
      image('../../docs/game_design/fg_stone_clock_preview/stone-clock-brass-material.webp'),
      image('../../docs/game_design/fg_stone_clock_preview/stone-clock-level-brass.webp'),
      image(atlas),
      image('../../assets/images/prototype/fg-entry-mist.webp').catch(()=>null),
      image('../../assets/images/prototype/fg-entry-meteor.webp').catch(()=>null),
      image('../../assets/images/prototype/fg-entry-wraith-ram.webp').catch(()=>null)
    ]).catch(error => {pending = null; throw error;});
    return pending;
  }

  // The last idle frame supplies the glass texture. The game reveals live reels
  // through the transparent canvas, while the studies draw a forest underneath.
  function createRadialGlass(ctx,snapshot,cx,cy){
    const canvas=ctx.canvas, {width:W,height:H}=canvas;
    const launchSpeed=1.25, tau=2*Math.PI;
    const clamp=x=>Math.min(1,Math.max(0,x));
    function clip(points,distance,sign) {
      const result=[];
      for(let i=0;i<points.length;i++){
        const a=points[i], b=points[(i+1)%points.length];
        const d=distance(a)*sign, e=distance(b)*sign;
        if(d>=0)result.push(a);
        if((d>=0)!==(e>=0)){
          const t=d/(d-e);
          result.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
        }
      }
      return result;
    }

    function fracture(seed){
      const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
      const shards=[];
      function add(p,chip=false){
        for(const [k,edge,sign] of [[0,0,1],[0,W,-1],[1,0,1],[1,H,-1]])p=clip(p,point=>point[k]-edge,sign);
        if(p.length<3)return;
        let area=0,x=0,y=0;
        const xs=p.map(a=>a[0]),ys=p.map(a=>a[1]);
        const l=Math.min(...xs),top=Math.min(...ys),w=Math.max(...xs)-l,h=Math.max(...ys)-top;
        for(let i=0;i<p.length;i++){
          const a=p[i],b=p[(i+1)%p.length],d=a[0]*b[1]-b[0]*a[1];
          area+=d; x+=d*(a[0]+b[0]); y+=d*(a[1]+b[1]);
        }
        if(area<1)return;
        x/=3*area;y/=3*area;
        const r=Math.hypot(x-cx,y-cy),ux=(x-cx)/r,uy=(y-cy)/r;
        const path=new Path2D();
        for(const [px,py] of p)path.lineTo(px,py);
        path.closePath();
        // Each shard rolls mainly around its long axis. Keep its point aimed at the impact.
        const sign=random()<.5?-1:1;
        const light=clamp(1-area/26000);
        shards.push({p,path,x,y,ux,uy,r,rect:[l,top,w,h],
          speed:(chip?445+random()*490:770+random()*480+light*75+r*.27), depth:90+random()*550,
          roll:sign*(2.2+random()*3.6+light*1.4),pitch:(random()-.5)*2.3,
          yaw:(random()-.5)*(chip?12:1.28), phase:random()*tau, thickness:chip?5+random()*3:10+random()*4});
      }
      // Neighbouring wedges share straight rays. Stagger their diagonal cross-cuts so
      // no concentric ring holds the centre together, even on the very first frame.
      const count=27, offset=random()*tau;
      const rays=Array.from({length:count},(_,i)=>{
        const a=offset+tau*(i+random()*.79)/count;
        return r=>[cx+Math.cos(a)*r,cy+Math.sin(a)*r];
      });
      rays.forEach((left,i)=>{
        const right=rays[(i+1)%count];
        let a=[cx,cy], b=a;
        // A crushed hub leaves small splinters between the long, tapered panes.
        if(random()<.62){
          const tip=22+random()*70, m=left(tip), n=right(15+random()*68);
          const knot=[.53*m[0]+.47*n[0],.53*m[1]+.47*n[1]];
          add([a,m,knot],true);add([a,knot,n],true);
          a=m;b=n;
        }
        let distance=185+random()*210;
        while(true){
          const slant=(random()-.5)*Math.min(254,(distance-93)*1.6);
          const c=left(distance+slant), d=right(distance-slant);
          if(a===b)add([a,c,d]);
          else if(random()<.48){
            if(random()<.5){add([a,c,b]);add([c,d,b]);}
            else {add([a,c,d]);add([a,d,b]);}
          }
          else add([a,c,d,b]);
          if(distance>1220)break;
          a=c;b=d;
          distance+=270+random()*217;
        }
      });
      // Cross-cut a few large panes after the original fracture is complete. Both
      // halves share one edge, and the untouched panes keep their original motion.
      const extra=Math.round(shards.length*.22);
      shards.sort((a,b)=>b.rect[2]*b.rect[3]-a.rect[2]*a.rect[3]);
      for(const s of shards.splice(0,extra)){
        const tilt=(random()-.5)*1.5;
        const nx=s.ux-tilt*s.uy,ny=s.uy+tilt*s.ux;
        const distance=p=>nx*(p[0]-s.x)+ny*(p[1]-s.y);
        add(clip(s.p,distance,1));
        add(clip(s.p,distance,-1));
      }
      return shards.sort((a,b)=>a.depth-b.depth);
    }

    const waveSpeed=1880*1.5, echoDelay=.045;
    const farEdge=Math.max(cy,H-cy);
    const farCorner=Math.hypot(Math.max(cx,W-cx),farEdge);

    // Short tapered accents run with the front of the impact. Using the replay
    // seed directly keeps the trajectories identical when scrubbing or toggling.
    function drawLeadingStreaks(t){
      if(t>=.32)return;
      const fade=clamp(t/.03)*clamp((.32-t)/.16);
      for(let i=0;i<17;i++){
        const phase=i*2.39996+seed*.37;
        const size=.5+.5*Math.sin(phase);
        const head=waveSpeed*t*(.89+.23*size);
        const length=Math.min(head*.59,68+96*size);
        const tail=head-length, width=1.25+1.6*size;
        ctx.save();
        ctx.rotate(i*tau/17+.095*Math.cos(phase*2)+seed*.051);
        const light=ctx.createLinearGradient(tail,0,head,0);
        light.addColorStop(0,'rgba(91,168,255,0)');
        light.addColorStop(.65,'rgba(148,214,255,.63)');
        light.addColorStop(.9,'rgba(237,251,255,.94)');
        light.addColorStop(1,'rgba(194,230,255,0)');
        ctx.fillStyle=light;
        ctx.globalAlpha=fade*(.48+.37*size);
        ctx.beginPath();ctx.moveTo(tail,0);
        ctx.lineTo(head-length*.14,-width);ctx.lineTo(head,0);
        ctx.lineTo(head-length*.14,width);ctx.closePath();ctx.fill();
        ctx.restore();
      }
    }

    // The streaks trail the same outward paths as the glass. The line switch
    // never advances the fracture generator or changes a pane's trajectory.
    function drawStreaks(t){
      if(t>=.44)return;
      const envelope=clamp(t/.045)*clamp((.44-t)/.24);
      ctx.save();
      ctx.translate(cx,cy);
      ctx.globalCompositeOperation='lighter';
      drawLeadingStreaks(t);
      for(const s of shards){
        if(s.r>440||s.phase>3.5)continue;
        const k=s.phase/3.5;
        const head=(s.r*.41+s.speed*launchSpeed*t)*(1+.33*k);
        const length=Math.min(head*.76,(138+206*k)*clamp(t/.08));
        const tail=head-length;
        if(tail>1060||length<2)continue;
        const half=1.2+2.35*k;
        const angle=Math.atan2(s.uy,s.ux)+.055*Math.sin(s.phase*9);
        ctx.save();ctx.rotate(angle);
        const tint=ctx.createLinearGradient(tail,0,head,0);
        tint.addColorStop(0,'rgba(89,164,255,0)');
        tint.addColorStop(.43,'rgba(145,212,255,.56)');
        tint.addColorStop(.78,'rgba(225,245,255,.96)');
        tint.addColorStop(1,'rgba(223,250,255,0)');
        ctx.fillStyle=tint;
        const line=(width,strength)=>{
          ctx.globalAlpha=envelope*strength;
          ctx.beginPath();ctx.moveTo(tail,0);
          ctx.lineTo(head-length*.18,-width);ctx.lineTo(head,0);
          ctx.lineTo(head-length*.18,width);ctx.closePath();ctx.fill();
        };
        line(half*3,.118);
        line(half,.51+.44*k);
        if(k>.72){
          ctx.rotate(.025);
          ctx.scale(.87,1);
          line(half*.37,.55);
        }
        ctx.restore();
      }
      ctx.restore();
    }

    function project(s,t){
      const {ux:u,uy:v}=s;
      const zoom=1600/(1600-t*s.depth);
      const radius=(s.r+s.speed*launchSpeed*t)*zoom;
      const x=cx+u*radius, y=cy+v*radius+93*t*t;
      const [l,top,w,h]=s.rect;
      const extent=(Math.hypot(w,h)+s.thickness)*zoom;
      if(x+extent<0||x-extent>W||y+extent<0||y-extent>H)return;
      const roll=t*s.roll, pitch=t*s.pitch, turn=t*s.yaw;
      const cr=Math.cos(roll),sr=Math.sin(roll),cp=Math.cos(pitch),sp=Math.sin(pitch);
      const a=u*Math.cos(turn)-v*Math.sin(turn),b=v*Math.cos(turn)+u*Math.sin(turn);
      // Project a rotated local radial/tangential/normal basis onto the canvas.
      const rx=a*cp,ry=b*cp,tx=a*sp*sr-b*cr,ty=b*sp*sr+a*cr;
      const xx=rx*u-tx*v,xy=ry*u-ty*v,yx=rx*v+tx*u,yy=ry*v+ty*u;
      const facing=cp*cr, depth=(facing<0?-1:1)*s.thickness/2;
      const dx=depth*(a*sp*cr+b*sr),dy=depth*(b*sp*cr-a*sr);
      const opacity=clamp((1.15-t)/.29);
      if(!opacity)return;
      ctx.save();
      ctx.translate(x,y);ctx.scale(zoom,zoom);
      ctx.globalAlpha=opacity;ctx.lineJoin='round';
      // The edge is a projected glass cross-section between the front and back faces.
      for(let i=0;i<s.p.length;i++){
        const p=s.p[i],q=s.p[(i+1)%s.p.length];
        const ax=xx*(p[0]-s.x)+yx*(p[1]-s.y),ay=xy*(p[0]-s.x)+yy*(p[1]-s.y);
        const ex=xx*(q[0]-p[0])+yx*(q[1]-p[1]),ey=xy*(q[0]-p[0])+yy*(q[1]-p[1]);
        const cross=ex*dy-ey*dx, len2=ex*ex+ey*ey;
        if(cross*Math.sign(facing)<.02 || len2<.01)continue;
        const gx=-ey*cross/len2,gy=ex*cross/len2;
        const highlight=(ey*.54-ex*.84)*Math.sign(facing)/Math.sqrt(len2);
        const edge=ctx.createLinearGradient(ax-gx,ay-gy,ax+gx,ay+gy);
        edge.addColorStop(0,'#d5f5ff');edge.addColorStop(.14,'#638da2');
        edge.addColorStop(.37,highlight>.25?'#6c9db2':'#23394e');
        edge.addColorStop(.74,highlight>.25?'#b1dcf2':'#456582');
        edge.addColorStop(1,'#f3fdff');
        ctx.beginPath();ctx.moveTo(ax-dx,ay-dy);ctx.lineTo(ax+ex-dx,ay+ey-dy);
        ctx.lineTo(ax+ex+dx,ay+ey+dy);ctx.lineTo(ax+dx,ay+dy);ctx.closePath();
        ctx.fillStyle=edge;ctx.fill();
      }
      ctx.translate(dx,dy);ctx.transform(xx,xy,yx,yy,0,0);ctx.translate(-s.x,-s.y);
      ctx.save();ctx.clip(s.path);
      ctx.drawImage(snapshot,...s.rect,...s.rect);
      const tilt=1-Math.abs(facing);
      const shine=(.5+.5*Math.cos(s.phase+t*11))**10;
      const reflection=ctx.createLinearGradient(l,top,l+w,top+h);
      reflection.addColorStop(0,'#34638c');reflection.addColorStop(.46,'#89bbd4');
      reflection.addColorStop(.54,'#f3feff');reflection.addColorStop(.64,'#8aafce');
      reflection.addColorStop(1,'#2a516f');
      ctx.globalAlpha=opacity*clamp(t*11)*(.055+.35*tilt+.27*shine);
      ctx.fillStyle=reflection;ctx.fillRect(...s.rect);
      ctx.restore();
      ctx.globalAlpha=opacity*(.56+.35*shine);
      ctx.lineWidth=1.7+tilt*1.3;ctx.strokeStyle='#dcf7ff';ctx.stroke(s.path);
      ctx.restore();
    }

    // Give each crest its own age, width and fading highlights.
    function drawCrest(t,echo){
      if(t<=0)return;
      const radius=waveSpeed*t;
      const width=Math.min(radius*.48,(28+115*t)*(echo ? .74 : 1));
      if(radius-width>=farCorner)return;
      // Keep both crests visible until they cross the more distant screen edge.
      const exit=clamp((farCorner+width-radius)/(farCorner+width-farEdge));
      const strength=clamp(t/.024)*(1-.32*clamp(radius/farEdge))*exit*(echo ? .8 : 1);
      ctx.save();ctx.translate(cx,cy);

      // Bend only the strip of glass at the leading edge. Leave the opening clear.
      ctx.save();
      ctx.beginPath();ctx.arc(0,0,radius,0,tau);
      ctx.arc(0,0,radius-width*.34,0,tau,true);ctx.clip('evenodd');
      const zoom=1+width*.21/radius;
      ctx.globalAlpha=.54*strength;
      ctx.scale(zoom,zoom);ctx.drawImage(canvas,-cx,-cy);
      ctx.restore();

      ctx.globalCompositeOperation='lighter';
      ctx.globalAlpha=strength;
      const light=ctx.createRadialGradient(0,0,radius-width,0,0,radius+width*.4);
      light.addColorStop(0,'rgba(62,148,243,0)');
      light.addColorStop(.44,'rgba(65,151,255,.10)');
      light.addColorStop(.64,'rgba(92,183,255,.27)');
      light.addColorStop(.705,'rgba(192,231,255,.60)');
      light.addColorStop(.75,'rgba(94,186,255,.19)');
      light.addColorStop(1,'rgba(61,135,240,0)');
      ctx.fillStyle=light;
      ctx.beginPath();ctx.arc(0,0,radius+width*.4,0,tau);
      ctx.arc(0,0,radius-width,0,tau,true);ctx.fill('evenodd');

      // Taper the highlights so the rim reads as a travelling ripple.
      for(const [start,span,offset] of [[.15,.98,0],[1.68,.61,.12],[2.61,1.25,0],[4.1,.42,.15],[4.88,.96,0]]){
        const r=radius-width*offset;
        const a=start+(echo ? .74-t*.6 : t*.45),b=a+span;
        const shine=ctx.createLinearGradient(r*Math.cos(a),r*Math.sin(a),r*Math.cos(b),r*Math.sin(b));
        shine.addColorStop(0,'rgba(175,224,255,0)');
        shine.addColorStop(.52,'rgba(197,233,255,.72)');
        shine.addColorStop(1,'rgba(175,224,255,0)');
        ctx.strokeStyle=shine;ctx.lineWidth=offset?1.7:2.8;
        ctx.beginPath();ctx.arc(0,0,r,a,b);ctx.stroke();
      }
      ctx.restore();
    }

    let seed=136719, shards=fracture(seed);
    return {
      replay(){shards=fracture(++seed);},
      draw(t,wave=true,lines=true){
        for(const s of shards)project(s,t);
        if(wave){
          drawCrest(t,false);
          drawCrest(t-echoDelay,true);
        }
        if(lines)drawStreaks(t);
      }
    };
  }

  // 145 panes and 55 chips. Keep this visual seed separate from the game's draw.
  function createMirrorGlass(c,snapshot,X,Y){
    const {width:W,height:H}=c.canvas,T=Math.PI*2;
    const {sin,cos,hypot,abs,min,max,pow}=Math;
    let seed;
    function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
    const sat=t=>min(1,max(0,t)),sm=(a,b,t)=>{let v=sat((t-a)/(b-a));return v*v*(3-2*v)},ease=t=>1-(1-sat(t))**3;
    const polar=(r,a)=>[X+r*cos(a),Y+r*sin(a)];
    const shards=[],cracks=[],dust=[],rays=[];
    function path(g,pts,close=true){g.beginPath();g.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)g.lineTo(...pts[i]);if(close)g.closePath()}
    function stroke(g,pts,col,w=1,close=false){path(g,pts,close);g.strokeStyle=col;g.lineWidth=w;g.stroke()}
    function aura(g,x,y,r,rgb,a){if(a<=0||r<1)return;let p=g.createRadialGradient(x,y,0,x,y,r);for(let [pos,q] of [[0,1],[.21,.55],[.59,.15],[1,0]])p.addColorStop(pos,'rgba('+rgb+','+(a*q)+')');g.fillStyle=p;g.fillRect(x-r,y-r,r*2,r*2)}
    function flare(g,x,y,r,rot=0){
      g.save();g.translate(x,y);g.rotate(rot);g.fillStyle='#f6ffff';path(g,[[-r,0],[-r*.07,-r*.04],[0,-r*.54],[r*.07,-r*.04],[r,0],[r*.07,r*.04],[0,r*.54],[-r*.07,r*.04]]);g.fill();g.restore()
    }
    function clip(p,k,edge,sign){
      const out=[];let a=p.at(-1);if(!a)return out;
      for(let b of p){let da=(a[k]-edge)*sign,db=(b[k]-edge)*sign;
        if((da>=0)!=(db>=0)){let t=da/(da-db);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}
        if(db>=0)out.push(b);a=b
      }return out
    }
    function shard(poly,chip=false){
      let p=poly;
      if(!chip){for(let [k,e,s] of [[0,0,1],[1,0,1],[0,W,-1],[1,H,-1]])p=clip(p,k,e,s)}
      if(p.length<3)return;
      const x=p.reduce((s,v)=>s+v[0],0)/p.length,y=p.reduce((s,v)=>s+v[1],0)/p.length;
      const dx=x-X,dy=y-Y,d=hypot(dx,dy),a=Math.atan2(dy,dx),local=p.map(v=>[v[0]-x,v[1]-y]);
      const radius=max(...local.map(v=>hypot(...v)));
      if(radius<4)return;
      const s={x,y,d,local,radius,chip,phase:rand()*T,axis:rand()*T,
        turn:(rand()>.5?1:-1)*(1.8+rand()*5.3)*(chip?1.8:1),spin:(rand()-.5)*(chip?15:5),
        dir:a+(rand()-.5)*.41,power:(.73+rand()*.63)*(chip?1.32:1),z:rand(),delay:d*.000132+rand()*.031,
        tint:rand(),src:[chip?140+rand()*660:x,chip?120+rand()*1330:y]};
      shards.push(s);
    }
    function fracture(){
      seed=64108;
      shards.length=cracks.length=dust.length=rays.length=0;
      // Wide sectors stay in larger panes while the narrow ones break into slivers.
      const n=20,widths=Array.from({length:n},(_,i)=>(i%5===1 ? 1.95 : i%5===3 ? .48 : .86)*(.8+.4*rand()));
      const step=T/widths.reduce((a,b)=>a+b,0);
      let angle=-.83;
      const angs=widths.map(w=>{const start=angle;angle+=step*w;return start});
      const rings=[0,64,155,368,633,991,1580].map((r,j)=>angs.map(a=>polar(r*(.84+rand()*.30),a+(rand()-.5)*.047)));
      for(let i=0;i<n;i++){
        let k=(i+1)%n;
        cracks.push(rings.map(r=>r[i]));
        for(let j=0;j<rings.length-1;j++){
          const a=rings[j][i],b=rings[j+1][i],d=rings[j][k],e=rings[j+1][k];
          if(j===0)shard([a,b,e]);else if(widths[i]>1.5&&j>=2)shard([a,b,e,d]);else if(rand()<.43){shard([a,b,d]);shard([b,e,d])}else if(rand()<.62){shard([a,b,e]);shard([a,e,d])}else shard([a,b,e,d]);
        }
      }
      for(let i=0;i<55;i++){
        let a=rand()*T,d=28+rand()*375,[x,y]=polar(d,a),size=4+rand()**3*55,r=rand()*T;
        shard([[x+size*cos(r),y+size*sin(r)],[x-size*cos(r),y-size*sin(r)],[x+size*.45*sin(r),y-size*.45*cos(r)]],true)
      }
      shards.sort((a,b)=>Number(a.chip)-Number(b.chip)||a.z-b.z);
      for(let i=0;i<310;i++)dust.push([rand()*T,rand(),rand(),rand(),rand()]);
      for(let i=0;i<135;i++)rays.push([i*T/135,rand(),rand(),rand(),rand()]);
    }
    // Project each slab around a tilted axis and preserve its original gate texture.
    function drawShard(s,t){
      const k=max(0,t-s.delay),rot=s.turn*k;
      const a=s.axis,u=cos(a),v=sin(a),cs=cos(rot),sn=sin(rot);
      const roll=k*s.spin,cr=cos(roll),sr=sin(roll);
      const m=u*u+v*v*cs,n=u*v*(1-cs),l=v*v+u*u*cs;
      const A=cr*m-sr*n,B=sr*m+cr*n,C=cr*n-sr*l,D=sr*n+cr*l;
      const dist=(s.chip?100:0)+s.power*(860*k+505*k*k)*(1-s.d*.00032);
      const x=s.x+cos(s.dir)*dist,y=s.y+sin(s.dir)*dist+490*k*k,z=k*(420+824*s.z);
      const depth=1420-z;if(depth<180)return;
      const zoom=1420/depth,px=X+(x-X)*zoom,py=Y+(y-Y)*zoom,sz=s.radius*zoom*1.48;
      if(px< -sz||px>W+sz||py< -sz||py>H+sz)return;
      const p=s.local.map(([i,j])=>{const r=1420/max(120,depth-sn*(u*j-v*i));return [X+(x-X+A*i+C*j)*r,Y+(y-Y+B*i+D*j)*r]});
      const light=sat(.16+.84*abs(sn)*abs(cos(a+roll-.78))),shine=pow(abs(cos(rot*1.38+s.phase+roll)),20);
      const alpha=(1-sm(.78,1.04,t))*(s.chip?sm(0,.055,k):1);if(alpha<.005)return;
      c.save();c.globalAlpha*=alpha;
      if(abs(sn)>.12){
        const thick=(s.chip?1.4:5.6)*zoom*abs(sn);
        c.save();c.translate(-thick*.55,thick);path(c,p);c.fillStyle='#1c123e';c.fill();c.strokeStyle='#94aaff';c.lineWidth=1.2;c.stroke();c.restore()
      }
      path(c,p);
      if(!s.chip){
        c.save();c.clip();
        c.translate(px,py);c.transform(A*zoom,B*zoom,C*zoom,D*zoom,0,0);
        const a=s.src[0],b=s.src[1],pad=s.radius*1.66+7;
        if(cs<0)c.scale(-1,1);
        // Flip the last gate frame on reverse faces. The real reels remain below this layer.
        c.drawImage(snapshot,a-pad,b-pad,pad*2,pad*2,-pad,-pad,pad*2,pad*2);c.restore()
      }
      const fade=s.chip?1:sm(0,.19,k);
      if(fade>0){
        const g=c.createLinearGradient(px-sz*.72,py-sz*.32,px+sz*.72,py+sz*.32),glint=light*.65+shine*.35;
        const cold=cs<0||s.tint<.5;
        g.addColorStop(0,cold?'#142453':'#381a72');g.addColorStop(.33,cold?'#88faff':'#b991ff');g.addColorStop(.4,'#f5fbff');g.addColorStop(.48,cold?'#6782c9':'#b995ed');g.addColorStop(.8,'#15112f');g.addColorStop(1,'#77adff');
        c.save();c.globalAlpha*=fade*(s.chip ? .97 : .18+glint*.74);c.fillStyle=g;c.fill();c.restore();
        if(shine>.6){c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=shine*.47*fade;c.fillStyle='#e6e4ff';c.fill();c.restore()}
      }
      c.globalAlpha*=s.chip?1:sm(-.006,.064,k);
      c.lineJoin='round';c.lineWidth=min(4,1.2*zoom+light*1.7);c.strokeStyle=s.tint<.52?'#a9e9ff':'#d1baff';c.stroke();
      if(!s.chip){
        const j=Math.floor(s.phase*p.length/T),b=p[(j+1)%p.length];
        stroke(c,[p[j],b],'#f9ffff',min(5,1.5+light*3));
        if(shine>.87&&k>.03)flare(c,b[0],b[1],min(39,sz*.32)*shine,.3)
      }
      c.restore()
    }

    function arc(r,a,b,color,w){
      c.beginPath();c.arc(X,Y,r,a,b);c.strokeStyle=color;c.lineWidth=w;c.stroke()
    }
    function shock(t){
      const life=sm(.81,.21,t);if(!life)return;
      const r=50+1040*ease(t*.98);
      c.save();c.globalAlpha=life;
      aura(c,X,Y,r*1.25,'30,7,61',.94);
      // Irregular, recurved slivers of shadow follow the pressure front.
      for(let [a,b,d,f,v] of rays){
        const out=r*(.45+b*.87),inner=out*sm(0,.47,t)*(.28+.61*v),h=d*d*.105+.012;
        const p=[polar(inner,a-h),polar(out*.67,a+h*.21),polar(out,a+.04*f),polar(out*.74,a+h),
            polar(out*.84,a+h*1.23),polar(out*.48,a+h*.9),polar(inner,a+h*.7)];
        path(c,p);c.fillStyle=v>.33?'#040216ec':'#260b43cb';c.fill();
        if(f>.67)stroke(c,p.slice(1,4),d>.51?'#ae73ff':'#6c3bf4',1+d*3)
      }
      c.globalCompositeOperation='lighter';
      aura(c,X,Y,280,'114,60,255',sm(.52,.11,t));
      c.restore()
    }
    // Keep the front visible across the glass until its inner edge clears the farthest corner.
    const ringExit=hypot(max(X,W-X),max(Y,H-Y))+16;
    function wave(t){
      const radius=38+3000*t;
      if(radius>ringExit)return;
      c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.72;
      for(let i=0;i<3;i++){
        const z=radius+i*8;
        arc(z,0,T,['#6626ef70','#9c79ffad','#c3faff'][i], [32,11,2][i])
      }
      c.restore()
    }
    function splinters(t){
      if(t>1.13)return;
      c.save();c.globalCompositeOperation='lighter';
      const f=sm(.255,.018,t);
      if(f>0){
        c.globalAlpha=f;
        for(let i=0;i<cracks.length;i++){
          const reach=(.06+6*t)*(.58+.65*rays[i][1]);
          let p=cracks[i].map(([x,y],j)=>[X+(x-X)*reach+(j%2)*17*reach,Y+(y-Y)*reach]);
          stroke(c,p,'#692cf281',9);stroke(c,p,i%3?'#b8afff':'#defaff',i%3?1.4:3);
        }
      }
      for(let [a,b,d,h,v] of dust){
        const k=t-d*.097;if(k<0)continue;
        let r=42+k*(395+1780*b)+k*k*250,tip=polar(r,a),m=sm(.93,.22,k)*sm(0,.08,k);
        c.globalAlpha=m*(.38+.62*v);
        stroke(c,[polar(r-(6+h**5*91)*sm(.6,.09,t),a),tip],v>.69?'#ffe7bd':v>.35?'#b994ff':'#92dfff',1+v*3);
        if(h>.83)flare(c,...tip,5+v*17+9*sin(t*27+d*37),a)
      }
      c.globalAlpha=1;
      aura(c,X,Y,630,'110,80,242',sm(.28,.026,t));
      aura(c,X,Y,370,'166,224,255',sm(.219,.05,t));
      aura(c,X,Y,160,'228,255,255',sm(.16,.025,t));
      c.restore()
    }

    fracture();
    function draw(t){
      if(t>=1.13)return;
      c.save();
      const force=0.5*sm(0,.024,t)*sm(.395,.017,t);
      const z=1+force*.042;
      c.translate(X+force*14*sin(t*121),Y+force*19*sin(t*94));
      c.scale(z,z);c.translate(-X,-Y);
      shock(t);
      if(t<.028){c.globalAlpha=1-sm(0,.028,t);c.drawImage(snapshot,0,0);c.globalAlpha=1}
      if(t<1.04)for(const s of shards)drawShard(s,t);
      wave(t);splinters(t);c.restore();
    }
    return {replay:fracture,draw};
  }

  // Coordinates use the same 942 × 1670 artboard as the gate and its glass.
  function drawMeteor(c,blade,ms) {
    const age=ms-1455, speed=1970/(175/1.5), head=-985+age*speed;
    c.clearRect(0,0,942,1670);
    if(age<0 || age>285)return;
    c.save();
    c.transform(.491,-.871,.871,.491,471,825);
    c.globalAlpha=1-smooth(143,220,age);
    c.drawImage(blade,head-2200,-192);
    // A fixed pattern avoids flicker when frames are skipped.
    c.strokeStyle='#bfeaff';
    for(let i=0;i<92;i++){
      const x=(i*733%1800)-870, t=(head-x)/speed, life=40+i*37%120;
      if(t<=0 || t>life)continue;
      const dx=.28+(i*13%77)/100,dy=(i%2?1:-1)*(.07+(i*19%50)/100);
      const start=Math.max(0,t-17);
      c.globalAlpha=(1-t/life)**1.65;
      c.lineWidth=i%3?1:2;
      c.beginPath();c.moveTo(x+dx*start,dy*start);c.lineTo(x+dx*t,dy*t);c.stroke();
    }
    c.restore();
  }

  function smooth(a,b,t){
    const u=Math.min(1,Math.max(0,(t-a)/(b-a)));
    return u*u*(3-2*u);
  }

  // The horns, eyes and mist share one transparent sprite. The right half
  // of the atlas retains the original crystal halo and rays.
  function apparition(view,atlas,ms,withFlash=true) {
    const density=smooth(655,1000,ms)*(1-smooth(1455,1610,ms));
    if(!atlas||!density)return;
    const grow=smooth(650,1455,ms),scale=.96+grow*.055;
    const center=1455+175/1.5/2;
    view.save();
    view.translate(471,974-22*grow);view.scale(scale,scale);
    view.globalAlpha=.25*density*(1-.74*smooth(1455,center+28,ms)*Number(withFlash));
    // Add headroom for the horns without shifting or resizing the face.
    const crown=54*1120/396;
    view.drawImage(atlas,2,2,396,450,-560,-550-crown,1120,1120+crown);
    view.restore();
  }

  // The halo sits behind the live SVG. Reuse the idle blade canvas for the front rays.
  function crystalFlash(view,front,atlas,ms,crystals) {
    const flash=smooth(1190,1335,ms)*(1-smooth(1335,1455,ms));
    if(!flash||!crystals.length)return;
    const box=front.canvas.getBoundingClientRect();
    if(!box.width||!box.height)return;
    const sx=942/box.width,sy=1670/box.height;
    front.clearRect(0,0,942,1670);
    view.save();front.save();
    view.globalCompositeOperation=front.globalCompositeOperation='lighter';
    view.globalAlpha=front.globalAlpha=flash;
    for(const art of crystals){
      const rect=art.getBoundingClientRect();
      const x=(rect.left+rect.width*.5-box.left)*sx,y=(rect.top+rect.height*.4-box.top)*sy;
      const unit=rect.width*sx/180;
      view.drawImage(atlas,400,0,400,460,x-200*unit,y-230*unit,400*unit,460*unit);
      front.drawImage(atlas,400,460,300,240,x-150*unit,y-120*unit,300*unit,240*unit);
    }
    view.restore();front.restore();
  }

  function create(screen,spins,[gate,title,stone,brass,fire,mist,blade,blessing],makeGlass=createRadialGlass) {
    const view = screen.getContext('2d');
    const {width:W, height:H} = screen;
    const cx = W/2, cy = 925, tau = Math.PI*2;
    const clamp = t => Math.max(0, Math.min(1,t));
    const layer = () => {
      const c = document.createElement('canvas');
      c.width=W; c.height=H;
      return c.getContext('2d');
    };
    const base = layer(), face = layer();
    const scale = .91;
    const dialRadius = 177;
    const pots = Array.from({length:10}, (_,i) => {
      const a = i*tau/10 - Math.PI/2;
      return {x:cx+230*scale*Math.cos(a), y:cy+230*scale*Math.sin(a),
        offset:Math.floor(86*((.12+i*.61803398875)%1))};
    });

    let backdrop=layer();
    function prepare() {
      const c = backdrop;
      c.imageSmoothingQuality='high';
      // Soften the gate only. Bleed past the edges to keep the canvas opaque.
      c.save();
      c.filter='blur(5px)';
      c.drawImage(gate,-15,-15*H/W,W+30,H+30*H/W);
      c.restore();
      base.drawImage(c.canvas,0,0);
      base.fillStyle='rgba(0,0,0,.70)';
      base.fillRect(0,0,W,H);
      paint(base,2430);
      face.drawImage(base.canvas,0,0);
    }

    function paint(c,ms) {
      const heading=smooth(1750,2010,ms),prompt=smooth(2170,2430,ms);
      const dial=smooth(1845,2100,ms),digits=smooth(2009,2200,ms);
      c.save();
      c.shadowColor='#000e'; c.shadowBlur=14; c.shadowOffsetY=9;
      c.save();
      c.globalAlpha=heading;
      c.translate(cx,H*.28-36*(1-heading));
      const zoom=1+.055*(1-heading);
      c.scale(zoom,zoom);
      c.translate(-cx,-H*.28);
      const titleH=W*.88*208/1254;
      c.drawImage(title,0,120,1254,208,W*.06,H*.28-titleH/2,W*.88,titleH);
      c.restore();
      c.globalAlpha=prompt;
      c.textAlign='center'; c.textBaseline='middle';
      c.font='bold 52px Georgia, "Times New Roman", serif';
      const prefix='Touch the screen to ', action='start', suffix='!', promptY=H*.80+11*(1-prompt);
      const bounds=c.measureText(prefix+action+suffix);
      const promptGold=c.createLinearGradient(0,promptY-bounds.actualBoundingBoxAscent,
        0,promptY+bounds.actualBoundingBoxDescent);
      promptGold.addColorStop(0,'#ffcb34');
      promptGold.addColorStop(.24,'#fff19a');
      promptGold.addColorStop(.53,'#ffce29');
      promptGold.addColorStop(.84,'#f09a10');
      promptGold.addColorStop(1,'#ffda55');
      c.save();
      c.textAlign='left';
      c.lineWidth=3;
      let left=cx-bounds.width/2;
      for(const part of [prefix,action,suffix]) {
        c.strokeStyle=part===action?'#592801':'#49250d';
        c.fillStyle=part===action?promptGold:'#ffe5a9';
        c.strokeText(part,left,promptY);
        c.fillText(part,left,promptY);
        left+=c.measureText(part).width;
      }
      c.restore();
      if(!dial){c.restore();return;}
      const size=.85+.176*dial-.026*smooth(2100,2235,ms);
      c.globalAlpha=dial;
      c.translate(cx,cy); c.scale(scale*size,scale*size);
      c.shadowBlur=32; c.shadowOffsetY=13;
      c.drawImage(stone,-298,-298,596,596);
      c.shadowBlur=0; c.shadowOffsetY=0;
      c.drawImage(brass,-298,-298,596,596);
      c.beginPath(); c.arc(0,0,dialRadius,0,tau); c.fillStyle='#000'; c.fill();
      c.globalAlpha=digits;
      const pop=1+.29*(1-digits);
      c.scale(pop,1.12*pop);
      c.font='bold 208px Georgia, "Times New Roman", serif';
      const text=c.measureText(String(spins));
      const x=(text.actualBoundingBoxLeft-text.actualBoundingBoxRight)/2;
      const y=(text.actualBoundingBoxAscent-text.actualBoundingBoxDescent)/2;
      const half=(text.actualBoundingBoxAscent+text.actualBoundingBoxDescent)/2;
      const gold=c.createLinearGradient(0,-half,0,half);
      for (const [stop,color] of [[0,'#ffcd55'],[.18,'#fff5c3'],[.49,'#ffca48'],[.8,'#e89821'],[1,'#ffdd7f']]) gold.addColorStop(stop,color);
      c.lineWidth=4; c.strokeStyle='#703308'; c.strokeText(String(spins),x,y+4);
      c.fillStyle=gold; c.fillText(String(spins),x,y);
      c.restore();
      if(c===view && ms>=1920){
        c.save();
        c.globalAlpha=smooth(1920,2105,ms);
        c.translate(cx,cy);c.scale(size,size);c.translate(-cx,-cy);
        flames(c,Math.floor((ms-1845)*.024)%86);
        c.restore();
      }
    }

    // Use the registered 128 x 240 brazier tiles and anchor from src/prototype/fg-counter.js.
    const k=scale*1.4168*308*Math.sin(Math.PI/10)/192;
    function flames(c,frame) {
      // Keep the moving flames and their glows out of the black dial.
      c.save();
      c.beginPath();
      c.rect(0,0,W,H);
      c.moveTo(cx+dialRadius*scale,cy);
      c.arc(cx,cy,dialRadius*scale,0,tau);
      c.clip('evenodd');
      for (const {x,y,offset} of pots) {
        const key=(frame+offset)%86;
        const glow=c.createRadialGradient(x,y-16,0,x,y-16,65);
        glow.addColorStop(0,'rgba(255,108,22,'+(.25+.06*Math.sin(tau*key/86))+')');
        glow.addColorStop(1,'rgba(255,108,22,0)');
        c.fillStyle=glow;
        c.fillRect(x-65,y-81,130,130);
        c.drawImage(fire,key%12*128,Math.floor(key/12)*240,128,240,
          x-128*k,y-352*k,256*k,480*k);
      }
      c.restore();
      screen.dataset.frame=frame;
    }

    function arrival(ms,index,front,crystals){
      view.clearRect(0,0,W,H);
      if(ms>=1490) {
        view.fillStyle='#000'; view.fillRect(0,0,W,H);
        view.globalAlpha=.3+.49*(1-smooth(1670,2190,ms));
        view.drawImage(backdrop.canvas,0,0);
        view.globalAlpha=1;
      }
      // Each 160 × 284 fog tile has one pixel of bleed on every side.
      if(index>=0 && index<48){
        view.drawImage(mist,index%8*162+1,Math.floor(index/8)*286+1,160,284,0,0,W,H);
      }
      if(front && blessing && ms<1610){
        apparition(view,blessing,ms);
        crystalFlash(view,front,blessing,ms,crystals);
      }
      if(ms>=1750)paint(view,ms);
    }

    const glass=makeGlass(view,face.canvas,cx,cy);
    prepare();
    return {
      arrival: mist && blade ? arrival : null,
      apparition: (ctx,ms,withFlash)=>apparition(ctx,blessing,ms,withFlash),
      blade: (c,ms)=>drawMeteor(c,blade,ms),
      idle(frame) {
        backdrop=null;
        face.drawImage(base.canvas,158,457,626,738,158,457,626,738);
        flames(face,frame);
        view.drawImage(face.canvas,0,0);
      },
      replay() { glass.replay(); },
      burst(elapsed,reduced,backdrop) {
        if (backdrop) view.drawImage(backdrop,0,0,W,H);
        else view.clearRect(0,0,W,H);
        if (reduced || !elapsed) {
          view.globalAlpha=reduced?1-clamp(elapsed/350):1;
          view.drawImage(face.canvas,0,0);
          view.globalAlpha=1;
        } else {
          glass.draw(elapsed/1000);
        }
      }
    };
  }
  globalThis.GameFGGate={load,create,createRadialGlass,createMirrorGlass};
})();
