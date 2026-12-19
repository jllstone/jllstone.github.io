/* GIF89a 整帧读取。Image 元素的动画时钟不受游戏暂停、回放和乐谱控制，
   因而直接读取内嵌 GIF 的色表、LZW 索引与帧时长。无网络请求、无图形合成模型。 */
(function(root){
  'use strict';
  function expand(src, min, count) {
    var clear=1<<min, end=clear+1, next=end+1, bits=min+1, prev=-1, first=0;
    var prefix=new Uint16Array(4096), value=new Uint8Array(4096), stack=new Uint8Array(4097), out=new Uint8Array(count);
    var off=0, shift=0, buffer=0, pos=0, i;
    for(i=0;i<clear;i++)value[i]=i;
    while(pos<count){
      while(shift<bits){
        if(off>=src.length)throw Error('GIF 索引流过短');
        buffer|=src[off++]<<shift;shift+=8;
      }
      var code=buffer&((1<<bits)-1); buffer>>>=bits;shift-=bits;
      if(code===clear){next=end+1;bits=min+1;prev=-1;continue;}
      if(code===end)break;
      var k=code, len=0;
      if(k===next&&prev>=0){stack[len++]=first;k=prev;}
      else if(k>=next)throw Error('GIF 字典索引越界');
      while(k>=clear){stack[len++]=value[k];k=prefix[k];}
      first=value[k];stack[len++]=first;
      while(len)out[pos++]=stack[--len];
      if(prev>=0&&next<4096) {
        prefix[next]=prev;value[next++]=first;
        if(next===(1<<bits)&&bits<12)bits++;
      }
      prev=code;
    }
    if(pos!==count)throw Error('GIF 帧长度不符');
    return out;
  }
  function decode(encoded) {
    var data=atob(encoded), p=6, frames=[], delay=0, dispose=0, transparent=-1;
    function u8(){return data.charCodeAt(p++);}
    function u16(){return u8()+256*u8();}
    function table(bits){
      if(!(bits&128))return null;
      var rgb=new Uint32Array(2<<(bits&7)), b=new Uint8Array(rgb.buffer);
      for(var i=0;i<b.length;i+=4){b[i]=u8();b[i+1]=u8();b[i+2]=u8();b[i+3]=255;}
      return rgb;
    }
    function blocks(keep){
      var size, a=keep?new Uint8Array(data.length-p):null, n=0;
      while((size=u8())){if(!keep)p+=size;else while(size--)a[n++]=u8();}
      return a;
    }
    if(data.slice(0,3)!=='GIF')throw Error('角色动画格式有误');
    var w=u16(),h=u16(),flag=u8();p+=2;
    if(w!==256||h!==256)throw Error('角色帧尺寸应为 256 × 256');
    var global=table(flag), canvas=new Uint32Array(w*h);
    while(p<data.length){
      var block=u8();
      if(block===59)break;
      if(block===33){
        if(u8()===249){
          p++;var ctl=u8();dispose=(ctl>>2)&7;delay=u16()*10;var tr=u8();transparent=ctl&1?tr:-1;p++;
        }else blocks(false);
        continue;
      }
      if(block!==44)throw Error('GIF 数据块错误');
      var x=u16(),y=u16(),dx=u16(),dy=u16(),bits=u8(),rgb=table(bits)||global,min=u8();
      if(x+dx>w||y+dy>h)throw Error('GIF 帧边界错误');
      var pixels=expand(blocks(true),min,dx*dy),saved=dispose===3?canvas.slice():null;
      var row=0,pass=0,interlace=bits&64;
      for(var j=0,ii=0;j<dy;j++){
        var ix=(y+row)*w+x;
        for(var xx=0;xx<dx;xx++){var ci=pixels[ii++];if(ci!==transparent)canvas[ix+xx]=rgb[ci];}
        if(!interlace)row++;else{
          row+=[8,8,4,2][pass];
          while(row>=dy&&pass<3)row=[0,4,2,1][++pass];
        }
      }
      frames.push({rgba:new Uint8Array(canvas.slice().buffer),duration:delay||100});
      if(dispose===2)for(var v=y;v<y+dy;v++)canvas.fill(0,v*w+x,v*w+x+dx);
      if(saved)canvas=saved;
      delay=dispose=0;transparent=-1;
    }
    return frames;
  }
  root.CQReadGIF=decode;
})(typeof window==='undefined'?globalThis:window);
