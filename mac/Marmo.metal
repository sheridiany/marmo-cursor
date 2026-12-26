#include <metal_stdlib>
using namespace metal;
struct Vertex { packed_float3 position, normal; packed_float4 bones, weights; float slot; packed_float4 fields; };
struct Varying { float4 position [[position]]; float3 normal; float4 fields; float height; int slot [[flat]]; };
// view: scale, sin tilt, centre height, cos tilt
vertex Varying bodyVertex(uint i [[vertex_id]], const device Vertex *v [[buffer(0)]], const device float4x4 *joint [[buffer(1)]], constant float4 &view [[buffer(2)]], constant float &coat [[buffer(3)]]) {
    Vertex a=v[i]; float4 w=a.weights,b=a.bones;

    if(a.slot>.5f&&a.fields.x>.5f&&abs(a.fields.x-coat)>.5f)return {float4(2,2,2,1),float3(0,1,0),float4(0),0,0}; // another coat's accessory
    float4x4 m=joint[int(b.x)];
    if(w.x==1.f && dot(m[0].xyz,m[0].xyz)==0.f)return {float4(2,2,2,1),float3(0,1,0),float4(0),0,0};
    if(w.x!=1.f)m=m*w.x+joint[int(b.y)]*w.y+joint[int(b.z)]*w.z+joint[int(b.w)]*w.w;
    float3 p=(m*float4(float3(a.position),1)).xyz;
    return {float4(p.x*view.x,((p.y-view.z)*view.w-p.z*view.y)*view.x,.5-.08*(p.z*view.w+p.y*view.y),1),(m*float4(float3(a.normal),0)).xyz,a.fields,p.y,int(a.slot+.5)};
}
static float edge(float f){float w=max(fwidth(f)*.8f,.0015f);return smoothstep(-w,w,f);}
fragment float4 bodyFragment(Varying v [[stage_in]], constant float4 *palette [[buffer(0)]], constant float4 &view [[buffer(1)]]) {
    int s=v.slot; float4 e=float4(edge(v.fields.x),edge(v.fields.y),edge(v.fields.z),edge(v.fields.w));
    if(v.height<-.035f&&s!=13&&s!=14)discard_fragment();
    float3 c=palette[s].rgb,n=normalize(v.normal);
    if(s==0){c=mix(c,palette[2].rgb,e.y);c=mix(c,palette[3].rgb,e.z);c=mix(c,palette[1].rgb,smoothstep(-.035f,.045f,v.fields.x));c=mix(c,palette[4].rgb,smoothstep(-.055f,.065f,v.fields.w));}
    if(s<5||s==11||s==12||s==13){
        float k=saturate(dot(n,float3(-.42,.76,.5))*.6f+.5f),facing=abs(dot(n,float3(0,view.y,view.w)));
        c*=mix(float3(.90,.865,.875),float3(1.025,1.02,1.01),smoothstep(.12f,.62f,k));
        c*=mix(float3(.89,.81,.77),float3(1),smoothstep(.03f,.27f,facing));
        float rim=(1.f-smoothstep(.06f,.54f,facing))*smoothstep(-.3f,.75f,n.y);
        c=mix(c,float3(1,.965,.91),.18f*rim);
        c*=.92f+.08f*smoothstep(0.f,.26f,v.height);
    }
    return float4(min(c,1.f),1);
}
// Outline the resolved silhouette, then lay the soft ground shadow underneath.
struct Quad { float4 position [[position]]; float2 uv; };
vertex Quad cover(uint i [[vertex_id]]) { float2 p=float2(i==1?2:0,i==2?2:0); return {float4(p.x*2-1,1-p.y*2,0,1),p}; }
fragment float4 cutout(Quad v [[stage_in]], texture2d<float> shape [[texture(0)]], constant float *u [[buffer(0)]]) {
    constexpr sampler s(filter::linear,address::clamp_to_zero);
    float4 f=shape.sample(s,v.uv); float rim=f.a;
    if(f.a<.998f)for(int i=0;i<16;i++){float a=6.2831853f*i/16;float2 d=float2(cos(a),sin(a))*u[0];rim=max(rim,max(shape.sample(s,v.uv+d).a,shape.sample(s,v.uv+d*.55f).a));}
    float2 d=(v.uv-float2(u[1],u[2]))/float2(u[3],u[4]);
    float shade=u[5]*exp(-1.9f*dot(d,d));
    float4 r=f+float4(1,.992,.965,1)*rim*(1-f.a);
    return r+float4(.10,.09,.08,1)*shade*(1-r.a);
}
