import * as T from "three";
const skyUV = `
vec2 skyUV(vec3 dir) {
  return vec2(atan(dir.z,dir.x)/6.2831853+.5,asin(clamp(dir.y,0.,1.))/1.5707963);
}
`;
export function evening(scene: T.Scene, panorama: T.Texture) {
  panorama.colorSpace = T.SRGBColorSpace;
  panorama.wrapS = T.RepeatWrapping;
  const sky = new T.Mesh(
    new T.SphereGeometry(1500, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { sky: { value: panorama } },
      vertexShader: `varying vec3 ray;
      void main(){ray=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;}`,
      fragmentShader: `uniform sampler2D sky;varying vec3 ray;${skyUV}
      void main(){gl_FragColor=vec4(texture2D(sky,skyUV(normalize(ray))).rgb,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);
  const water = new T.ShaderMaterial({
    uniforms: { sky: { value: panorama }, t: { value: 0 } },
    vertexShader: `varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
    fragmentShader: `varying vec3 v;uniform float t;uniform sampler2D sky;${skyUV}
      float wave(vec2 p,vec2 k,float speed){
        float phase=dot(p,k)+t*speed;
        phase+=1.4*sin(p.x*.071+p.y*.11)+.75*sin(p.y*.161-p.x*.059);
        return cos(phase)*(1.-smoothstep(.45,2.8,fwidth(phase)));
      }
      void main(){
        vec2 p=v.xz;float w1=wave(p,vec2(.34,1.18),1.04),w2=wave(p,vec2(.81,-.68),.85);
        float chop=wave(p,vec2(1.55,2.73),1.65)*(.55+.45*sin(p.x*.18+t*.23));
        vec3 n=normalize(vec3(.045*w1+.037*w2+.018*chop,1.,.077*w1-.034*w2+.032*chop));
        vec3 eye=normalize(v-cameraPosition),r=reflect(eye,n);
        float range=length(v-cameraPosition);
        vec3 reflection=textureLod(sky,skyUV(r),5.6).rgb;
        float fresnel=.14+.46*pow(1.-clamp(dot(-eye,n),0.,1.),3.);
        vec3 c=mix(vec3(.019,.089,.134),reflection,fresnel);
        vec3 sun=normalize(vec3(-.905,.060,.422));
        float sheen=pow(max(dot(r,sun),0.),1250.);
        c+=vec3(.8,.42,.14)*sheen*(1.-smoothstep(140.,850.,range));
        vec3 haze=textureLod(sky,vec2(skyUV(eye).x,.016),5.5).rgb;
        c=mix(c,haze,.82*smoothstep(160.,900.,range));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sea = new T.Mesh(new T.PlaneGeometry(5200, 5200), water);
  sea.rotation.x = -Math.PI / 2;
  scene.add(sea);
  return water;
}
