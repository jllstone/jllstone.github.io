/* 成器 · 第十八版。图像播放与场景定位。每个角色一次提交完整画格。
   美术帧已包含身体、衣褶和随身物。无需骨骼、人物网格或逐件重组。 */
(function(root){
  'use strict';
  var art=root.CQMedia, book=root.CQCatalog, stills={}, decoderCache=new Map(), states=new WeakMap();
  function png(key){
    if(!art.still[key])return null;
    if(!stills[key]){
      var im=stills[key]=new Image();
      im.src='data:image/png;base64,'+art.still[key];
    }
    return stills[key];
  }
  function portrait(id,role){
    var c=document.querySelector('#'+id+' canvas'), im=png(role+'/stand/front');
    if(!c||!im)return;
    var render=function(){
      var ctx=c.getContext('2d');ctx.clearRect(0,0,100,100);
      ctx.drawImage(im,role==='alan'?71:75,43,111,111,0,0,100,100);
    };
    if(im.complete)render();else im.addEventListener('load',render,{once:true});
  }
  portrait('w0','alan');portrait('w1','master');
  Object.keys(art.still).forEach(png);
  function icon(ctx,role,action,x,y,h,view){
    var im=png(role+'/'+book.roles[role].actions[action].poses[0]+'/'+(view||'front'));
    if(im&&im.naturalWidth)ctx.drawImage(im,x-h*128/192,y-h*244/192,h*256/192,h*256/192);
  }
  function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
  function orient(yaw,B){
    var d=yaw-Math.atan2(B[2][0],B[2][2]), face=Math.round(Math.acos(Math.max(-1,Math.min(1,Math.cos(d))))*4/Math.PI);
    var high=B[2][1]>.91||(B[2][1]>.67&&face<=1);
    return {view:high?'high':['front','diag','side','rear','back'][face],flip:!high&&face!==0&&face!==4&&Math.sin(d)>0};
  }
  function select(a,B,t) {
    var m=orient(a.yaw,B), role=a.role, spec=book.roles[role].actions[a.action];
    var duration=spec.delay.reduce(function(x,y){return x+y;},0);
    var ph=a.o.phase, elapsed=ph===undefined?((t*1000+(role==='master'?381:0))%duration):Math.min(.999999,Math.max(0,ph))*duration;
    var i=0;
    while(i+1<spec.delay.length&&elapsed>=spec.delay[i])elapsed-=spec.delay[i++];
    m.index=i;m.pose=spec.poses[i];m.anim=role+'/'+a.action+'/'+m.view;m.id=role+'/'+m.pose+'/'+m.view;
    m.mark=role==='alan'&&art.marks[m.pose]&&art.marks[m.pose][m.view];
    m.scale=a.h*(1-.105*B[2][1]*B[2][1]);
    return m;
  }
  function add(list,role,action,pos,yaw,h,opt){
    var a={actor:true,role:role,action:action,p:pos.slice(),yaw:yaw,h:h,o:opt||{}};
    list.push(a);
    if(role!=='alan'||!a.o.cam)return;
    var B=a.o.cam, m=select(a,B,a.o.time||0);
    var mark=m.mark&&m.mark.light;
    if(!mark)return;
    var dx=(mark[0]-128)*(m.flip?-1:1)*m.scale/192;
    var dy=(244-mark[1])*m.scale/192;
    var up=Math.min(dy/Math.max(.2,B[1][1]),h*1.1), shift=dy-up*B[1][1];
    return {lamp:pos.map(function(v,i){return v+B[0][i]*dx+(i===1?up:0)+B[1][i]*shift;})};
  }
  function pixels(m){
    var hit=decoderCache.get(m.anim);
    if(!hit){
      hit=root.CQReadGIF(art.animation[m.anim]);
      if(decoderCache.size>=6)decoderCache.delete(decoderCache.keys().next().value);
      decoderCache.set(m.anim,hit);
    }
    return hit[m.index].rgba;
  }
  // 平面只在屏幕上展开，深度斜率统一。地形参与遮挡，人物间不会逐肢交错。
  // 相邻且画格、尺寸、深度策略相同的角色可在一次调用里完成。
  // 固定顶点带位置编号，逐批只传人物脚下坐标。沿用原有前后顺序和三角形对角线。
  var GROUP=48;
  var vertex=[
    'attribute vec3 corner; uniform vec3 bases['+GROUP+'],sc; uniform vec4 opt; uniform vec2 shadow;uniform float clearance;',
    'varying vec2 uv;',
    'void main(){vec3 base=bases[int(corner.z)];uv=corner.xy; vec2 d=(vec2(corner.x,1.-corner.y)-vec2(.5,.046875))*opt.x*1.33333333;',
    'if(opt.y<0.)uv.x=1.-uv.x;',
    'float depth=d.y*opt.z+clearance;',
    'if(shadow.x>.0){d=vec2(corner.x-.5,.5-corner.y)*shadow;depth=d.y*opt.w+clearance;}',
    'gl_Position=vec4((base.xy+d)*sc.xy+vec2(0.,sc.z),-(base.z+depth)*.02,1.);}'
  ].join('\n');
  var fragment=[
    'precision highp float; varying vec2 uv; uniform sampler2D frame; uniform vec2 shadow;',
    'uniform float alpha; uniform vec3 band[7];uniform vec2 belt;',
    'void main(){',
    'if(shadow.x>.0){float a=1.-smoothstep(.08,.5,length(uv-.5));a*=.34*alpha;gl_FragColor=vec4(vec3(.085,.048,.05)*a,a);return;}',
    'vec4 c=texture2D(frame,uv);if(c.a<.035)discard;',
    'if(belt.x>0.){vec2 q=uv*256.-belt;float j=floor((q.x+13.3)/3.8);',
    ' if(abs(q.y)<2.8&&j>=0.&&j<7.&&fract((q.x+13.3)/3.8)>.12&&c.r>c.g&&c.g>c.b){',
    '   for(int k=0;k<7;k++){if(j==float(k))c.rgb=mix(c.rgb,band[k]*c.a,.94);}}}',
    'gl_FragColor=c*alpha;}'
  ].join('\n');
  function init(gl){
    function shader(kind,src){
      var s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      return s;
    }
    var pr=gl.createProgram();
    gl.attachShader(pr,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(pr,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
    var u={};['bases[0]','sc','opt','frame','shadow','clearance','alpha','belt','band[0]'].forEach(function(n){u[n]=gl.getUniformLocation(pr,n);});
    var buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    var corners=[], bases=new Float32Array(GROUP*3), slices=[];
    for(var i=0;i<GROUP;i++){
      corners.push(0,0,i, 1,0,i, 0,1,i, 0,1,i, 1,0,i, 1,1,i);
      slices[i+1]=bases.subarray(0,(i+1)*3);
    }
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(corners),gl.STATIC_DRAW);
    var state={pr:pr,u:u,a:gl.getAttribLocation(pr,'corner'),buffer:buffer,pool:new Map(),bases:bases,slices:slices};
    states.set(gl,state);return state;
  }
  function bind(gl,s,m){
    var im=png(m.id), usePNG=im&&im.naturalWidth, name=(usePNG?'p':'g')+m.id;
    var tex=s.pool.get(name);
    if(!tex){
      if(s.pool.size>=72){var oldest=s.pool.keys().next().value;gl.deleteTexture(s.pool.get(oldest));s.pool.delete(oldest);}
      tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!!usePNG);
      if(usePNG)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
      else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels(m));
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
    }else{gl.bindTexture(gl.TEXTURE_2D,tex);s.pool.delete(name);}
    s.pool.set(name,tex);
  }
  function draw(gl,v,list){
    var batch=[],B=v.cam;
    for(var i=0;i<list.length;i++){
      var a=list[i];if(!a.actor)continue;
      var p=a.p,d=[p[0]-v.center[0],p[1]-v.center[1],p[2]-v.center[2]];
      var x=dot(B[0],d), y=dot(B[1],d), z=dot(B[2],d);
      if(Math.abs(x*v.sx)>1+a.h*v.sx||Math.abs(y*v.sy+v.offY)>1+a.h*v.sy*1.3)continue;
      var visual=select(a,B,v.time||0);
      batch.push({a:a,m:visual,x:x,y:y,z:z,alpha:(a.o.alpha===undefined?1:a.o.alpha)*v.ga});
    }
    if(!batch.length)return false;
    var s=states.get(gl)||init(gl),u=s.u,pitch=B[2][1],slope=Math.min(.93,pitch/Math.max(.15,B[1][1]));
    batch.sort(function(a,b){return (a.z-a.y*slope)-(b.z-b.y*slope);});
    for(var k=0;k<8;k++)gl.disableVertexAttribArray(k);
    gl.useProgram(s.pr);gl.bindBuffer(gl.ARRAY_BUFFER,s.buffer);
    gl.enableVertexAttribArray(s.a);gl.vertexAttribPointer(s.a,3,gl.FLOAT,false,0,0);
    gl.activeTexture(gl.TEXTURE0);gl.uniform1i(u.frame,0);gl.uniform3f(u.sc,v.sx,v.sy,v.offY);
    gl.depthMask(false);gl.uniform2f(u.belt,0,0);
    gl.uniform4f(u.opt,1,1,slope,-B[1][1]/Math.max(.09,pitch));
    function group(from,shadow){
      var first=batch[from], a=first.a, m=first.m, n=0;
      while(n<GROUP && from+n<batch.length){
        var b=batch[from+n], item=b.a;
        if(n && (b.alpha!==first.alpha || item.h!==a.h || !!item.o.stair!==!!a.o.stair))break;
        if(n && !shadow && (b.m.id!==m.id || b.m.flip!==m.flip || item.o.belt || a.o.belt))break;
        var dy=shadow && item.o.groundY!==undefined ? item.o.groundY-item.p[1] : 0;
        s.bases[3*n]=b.x;s.bases[3*n+1]=b.y+dy*B[1][1];s.bases[3*n+2]=b.z+dy*pitch;
        n++;
      }
      gl.uniform3fv(u['bases[0]'],s.slices[n]);
      gl.uniform1f(u.alpha,first.alpha);
      if(shadow){
        gl.uniform1f(u.clearance,a.o.stair ? .15:.028);
        gl.uniform2f(u.shadow,a.h*.62,a.h*.42*Math.max(.15,pitch));
      }else{
        var mark=m.mark&&m.mark.belt;
        bind(gl,s,m);
        gl.uniform4f(u.opt,m.scale,m.flip?-1:1,slope,0);
        gl.uniform1f(u.clearance,a.o.stair ? .20:.043);
        if(mark&&a.o.belt&&m.view!=='rear'&&m.view!=='back'){
          gl.uniform2fv(u.belt,mark);gl.uniform3fv(u['band[0]'],new Float32Array([].concat.apply([],a.o.belt)));
        }else gl.uniform2f(u.belt,0,0);
        gl.depthMask(first.alpha>.96);
      }
      gl.drawArrays(gl.TRIANGLES,0,6*n);
      return n;
    }
    var j;
    for(j=0;j<batch.length;)j+=group(j,true);
    gl.uniform2f(u.shadow,0,0);
    for(j=0;j<batch.length;)j+=group(j,false);
    gl.depthMask(true);return true;
  }
  root.CQActors={add:add,draw:draw,icon:icon};
})(window);
