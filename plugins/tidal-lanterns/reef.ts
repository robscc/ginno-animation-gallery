import * as T from "three";

// Coordinates of the polar net: longitude, distance down the bell or arm, organ index.
export function medusa() {
  const points: number[] = [],
    faces: number[] = [];
  function surface(organ: number, cols: number, rows: number) {
    const base = points.length / 3;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const a = base + j * (cols + 1) + i,
          b = a + cols + 1;
        points.push(i / cols, j / rows, organ);
        if (i < cols && j < rows) faces.push(a, b, a + 1, a + 1, b, b + 1);
      }
  }
  surface(0, 96, 26);
  surface(1, 48, 14);
  for (let arm = 2; arm < 22; arm++) surface(arm, arm < 6 ? 6 : 1, 36);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(faces);
  return geometry;
}

export function tissue() {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      phase: { value: 0 },
      tint: { value: new T.Vector3() },
      pose: { value: new T.Vector3() },
      focus: { value: 0 },
    },
    vertexShader: `
    uniform float phase;
    uniform vec3 pose;
    varying vec3 net, point;
    void main(){
      net=position;
      float u=net.x,v=net.y,k=net.z;
      float a=6.2831853*u, t=phase;
      float pump=pose.x*(.5+.5*sin(t));
      float r=1.-.24*pump;
      vec3 p;
      if(k<1.5){
        float latitude=v*(k<.5?1.78:3.14159);
        float radius=r*sin(latitude)*(1.+.045*cos(12.*a)*v*v);
        float h=cos(latitude)*(.84+.22*pump)+.09*cos(12.*a)*pow(v,5.);
        if(k>.5){radius*=.43+.09*cos(4.*a);h=h*.38+.12;}
        p=vec3(radius*cos(a),h,radius*sin(a));
      } else {
        bool lace=k<5.5;
        float root=(k-2.)*1.5707963;
        if(!lace) root=(k-6.)*.39269908;
        float sweep=root+v*(lace?3.:.35)+.14*sin(t-v*5.+root);
        float span=mix(lace?.24:.93*r,pose.z,v);
        float len=(lace?1.52:1.88+.38*sin(k*7.))*pose.y;
        float w=(lace?.16:.025)*(1.-.83*v);
        p=vec3(cos(sweep)*span,-.12-len*v,sin(sweep)*span);
        p.x+=v*(.27*sin(5.*v-t*.72+k*.3)+.14*sin(9.*v-t+k))+(u-.5)*2.*w;
        if(lace){p.z+=w*sin(40.*v+u*6.+t);p.y+=.08*u*sin(32.*v+t+k);}
      }
      vec4 eye=modelViewMatrix*vec4(p,1.);
      point=eye.xyz;
      gl_Position=projectionMatrix*eye;
    }`,
    fragmentShader: `
    uniform vec3 tint;
    uniform float focus;
    varying vec3 net, point;
    void main(){
      float a=net.x*6.2831853,v=net.y,k=net.z;
      vec3 c=tint;
      if(k<.5){
        vec3 n=normalize(cross(dFdx(point),dFdy(point)));
        float edge=pow(1.-abs(n.z),2.);
        float pearl=pow(max(0.,dot(n,normalize(vec3(-.4,.61,.69)))),14.);
        float vein=pow(.5+.5*cos(12.*a+.5*sin(v*11.)),20.);
        float rim=smoothstep(.87,.99,v);
        float beads=pow(.5+.5*cos(48.*a),6.)*smoothstep(.91,.94,v);
        c=c*(.055+.18*edge+.19*vein+.33*rim)+vec3(.55,.91,1.)*(.22*edge+.32*pearl+.52*beads);
      }else if(k<1.5){c=(c+vec3(.24,.13,.08))*(.16+.15*cos(a*4.));}
      else if(k<5.5){c*= (.2+.28*pow(abs(net.x*2.-1.),3.))*(1.-v*.91);}
      else {c*= (.78+.21*sin(47.*v+k))*(1.-v*.86);}
      gl_FragColor=vec4(c*(1.+.12*focus),1.);
    }`,
  });
}

export function ocean() {
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, aspect: { value: 1 } },
    depthWrite: false,
    vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy, .999, 1.);}`,
    fragmentShader: `varying vec2 st;uniform float time,aspect;
    void main(){
      float x=(st.x-.5)*aspect,y=st.y;
      float s=(x+.26)/(1.65-y), t=time*.13;
      float ray=.56+.21*sin(26.*s+t)+.13*sin(55.*s-t)+.10*cos(92.*s+t);
      vec3 sea=mix(vec3(.035,.025,.12),vec3(.008,.16,.235),y);
      sea+=vec3(.02,.49,.53)*ray*y*y*exp(-s*s*1.95);
      sea+=vec3(.13,.045,.18)*exp(-5.*length(vec2(x-.45,y-.18)));
      for(int i=0;i<4;i++){
        float f=float(i),q=x*(4.+f)+f*3.;
        float hill=.16-.05*f+.052*sin(q)+.027*cos(q*2.7)+.01*sin(q*11.)+.13*pow(abs(st.x*2.-1.),4.);
        sea=mix(sea,vec3(.008,.034,.088)*(1.55-.32*f),smoothstep(-.005,.005,hill-y));
      }
      gl_FragColor=vec4(sea,1.);
    }`,
  });
  const sea = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  sea.frustumCulled = false;
  return sea;
}

export function plankton() {
  const g = new T.BufferGeometry();
  const coords = Array.from(
    { length: 1800 },
    (_, i) => (((Math.sin(i * 391.7) * 43758.5453) % 1) + 1) % 1,
  );
  g.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  const m = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: { time: { value: 0 }, pixel: { value: 1 } },
    vertexShader: `uniform float time,pixel; varying float light;
      void main(){light=position.z;vec2 xy=position.xy;
      xy.y=fract(xy.y+time*(.003+.012*light));xy.x+=.012*sin(time*.42+position.y*19.);
      gl_Position=vec4(xy*2.-1.,.95,1.);gl_PointSize=pixel*(1.2+5.*pow(light,6.));}`,
    fragmentShader: `varying float light;void main(){float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(.4,.88,1.,(.12+.44*light)*(1.-smoothstep(.0,.5,r)));}`,
  });
  const dust = new T.Points(g, m);
  dust.frustumCulled = false;
  return dust;
}
