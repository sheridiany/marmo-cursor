import AppKit
import Metal
import QuartzCore
import JavaScriptCore

struct Beat { var kind="follow", toe=CGPoint.zero, sound="", idle=0.0, contact=0.0, age=0.0, calm=0 }

// JavaScriptCore runs the same rig.js as the playground. Input, results and joint
// matrices live in shared typed arrays, so a frame crosses the bridge without boxing.
final class Marmot {
    static let span=SIMD2<Float>(5,4), center:Float=1.33, tilt:Float=0.29
    struct Part {let start,count:Int, coat,joint:Int}
    struct Mesh {let vertices,indices:MTLBuffer, parts:[Part], reach:[Float], binds:[SIMD4<Float>], species:Int}
    let device:MTLDevice, queue:MTLCommandQueue
    let body,finish:MTLRenderPipelineState, depth:MTLDepthStencilState
    let species:[Int]
    private var mesh:Mesh?
    let script=JSContext()!, frame,input,stats,matrices:JSValue
    let names,orders,kinds,cues:[String], palettes:[[Float]]
    var coat=0, joints=[Float](repeating:0,count:960), shadow=[Float](repeating:0,count:5)
    private var shape:MTLTexture?, samples:MTLTexture?, deep:MTLTexture?, last:MTLCommandBuffer?
    var gpuError=false, submitted=0
    // Where the picture sits inside its window, in body units. See App.place().
    var shift=SIMD2<Float>()

    init() throws {
        func url(_ n:String,_ e:String)->URL {Bundle.main.url(forResource:n,withExtension:e)!}
        device=MTLCreateSystemDefaultDevice()!;queue=device.makeCommandQueue(maxCommandBufferCount:4)!
        let lib=try device.makeLibrary(source:String(contentsOf:url("Marmo","metal"),encoding:.utf8),options:nil)
        let d=MTLRenderPipelineDescriptor()
        d.vertexFunction=lib.makeFunction(name:"bodyVertex");d.fragmentFunction=lib.makeFunction(name:"bodyFragment")
        d.colorAttachments[0].pixelFormat = .bgra8Unorm;d.depthAttachmentPixelFormat = .depth32Float;d.rasterSampleCount=4
        body=try device.makeRenderPipelineState(descriptor:d)
        let p=MTLRenderPipelineDescriptor()
        p.vertexFunction=lib.makeFunction(name:"cover");p.fragmentFunction=lib.makeFunction(name:"cutout");p.colorAttachments[0].pixelFormat = .bgra8Unorm
        finish=try device.makeRenderPipelineState(descriptor:p)
        let z=MTLDepthStencilDescriptor();z.depthCompareFunction = .less;z.isDepthWriteEnabled=true;depth=device.makeDepthStencilState(descriptor:z)!
        script.exceptionHandler={_,e in NSLog("Marmo: %@",e?.toString() ?? "script error")}
        for f in ["joints","data","rig"] {script.evaluateScript(try String(contentsOf:url(f,"js"),encoding:.utf8),withSourceURL:url(f,"js"))}
        let js=script
        func value(_ s:String)->JSValue {js.evaluateScript(s)!}
        func strings(_ s:String)->[String] {value(s).toArray() as! [String]}
        species=value("MarmoRig.pet").toArray() as! [Int]
        frame=value("Kit.nativeStep");input=value("Kit.input");stats=value("Kit.stats");matrices=value("Kit.matrices")
        names=strings("MarmoRig.names");orders=strings("Kit.orders");kinds=strings("Kit.kinds");cues=strings("Kit.cues")
        palettes=(value("MarmoRig.palettes.map(p=>p.flatMap(s=>[0,2,4].map(i=>parseInt(s.slice(i,i+2),16)/255).concat(1)))").toArray() as! [[NSNumber]]).map{$0.map(\.floatValue)}
    }
    // Only the current species stays resident; every colour of it shares one mesh.
    // A command buffer retains its own buffers through GPU completion.
    private func selectMesh(_ index:Int)->Bool {
        if mesh?.species==index {return true}
        func buffer(_ name:String)->MTLBuffer? {
            guard let url=Bundle.main.url(forResource:name+String(index),withExtension:"bin"),
                  let data=try? Data(contentsOf:url,options:.mappedIfSafe), !data.isEmpty else {return nil}
            return data.withUnsafeBytes{device.makeBuffer(bytes:$0.baseAddress!,length:data.count)}
        }
        func numbers(_ s:String)->[[Double]] {(script.evaluateScript(s)?.toArray() as? [[NSNumber]] ?? []).map{$0.map(\.doubleValue)}}
        guard let vertices=buffer("vertices"),let indices=buffer("indices") else {return false}
        let parts=numbers("MarmoRig.parts[\(index)]").map{Part(start:Int($0[0]),count:Int($0[1]),coat:Int($0[2]),joint:Int($0[3]))}
        let binds=numbers("MarmoRig.pets[\(index)].binds").map{SIMD4<Float>(Float($0[0]),Float($0[1]),Float($0[2]),1)}
        let reach=numbers("[MarmoRig.reach[\(index)]]").first?.map(Float.init) ?? []
        guard !parts.isEmpty,binds.count*16<=joints.count,reach.count>=binds.count else {return false}
        mesh=Mesh(vertices:vertices,indices:indices,parts:parts,reach:reach,binds:binds,species:index)
        return true
    }
    func step(_ p:CGPoint,_ dt:Double,_ h:Double,_ action:String,_ reset:Bool,_ naps:Bool,_ typing:Bool=false,_ talking:Bool=false,held:Bool=false,side:Int=1,scroll:Double=100,clearance:Double=2,strike:Bool=false)->Beat? {
        let c=script.jsGlobalContextRef!
        // JSCore typed-array pointers expire at the next JS API call.
        guard !gpuError,selectMesh(species[coat]),let order=orders.firstIndex(of:action),
              let give=JSObjectGetTypedArrayBytesPtr(c,input.jsValueRef,nil)?.assumingMemoryBound(to:Double.self) else {return nil}
        let flag={(b:Bool) in b ? 1.0:0.0}
        give[0]=p.x;give[1] = -p.y;give[2]=dt;give[3]=h;give[4]=Double(order);give[5]=flag(reset);give[6]=flag(naps);give[7]=flag(typing);give[8]=flag(talking)
        give[9]=Double(coat);give[10]=flag(held);give[11]=Double(side);give[12]=scroll;give[13]=clearance;give[14]=flag(strike)
        var fault:JSValueRef?
        _=JSObjectCallAsFunction(c,frame.jsValueRef,nil,0,nil,&fault)
        if let fault {NSLog("Marmo: %@",JSValue(jsValueRef:fault,in:script)?.toString() ?? "script error");return nil}
        guard let ptr=JSObjectGetTypedArrayBytesPtr(c,matrices.jsValueRef,nil) else {return nil}
        joints.withUnsafeMutableBytes{$0.baseAddress!.copyMemory(from:ptr,byteCount:$0.count)}
        guard let v=JSObjectGetTypedArrayBytesPtr(c,stats.jsValueRef,nil)?.assumingMemoryBound(to:Double.self),v[0].isFinite,v[1].isFinite else {return nil}
        let k=Marmot.span
        shadow[0]=0.5+Float(v[5])/k.x
        shadow[1]=0.5+(Marmot.center*cos(Marmot.tilt)+Float(v[6])*sin(Marmot.tilt))/k.y
        shadow[2]=Float(v[7])/k.x;shadow[3]=Float(v[8])/k.y;shadow[4]=Float(v[9])
        let kind=Int(v[10]),sound=Int(v[11])
        return Beat(kind:kinds.indices.contains(kind) ? kinds[kind]:"follow",toe:CGPoint(x:v[0],y:v[1]),sound:cues.indices.contains(sound) ? cues[sound]:"",idle:v[2],contact:v[3],age:v[4],calm:min(2,max(0,Int(v[12]))))
    }
    // Pixels the picture can touch: every visible joint's reach, the sticker outline and the shadow.
    private func box(_ mesh:Mesh,_ size:SIMD2<Int>,_ shade:[Float])->MTLScissorRect? {
        let a=sin(Marmot.tilt),b=cos(Marmot.tilt);var lo=SIMD2<Float>(repeating:9),hi=SIMD2<Float>(repeating:-9)
        joints.withUnsafeBufferPointer { m in
            for i in mesh.binds.indices where mesh.reach[i]>0 {
                let o=i*16,x=SIMD4(m[o],m[o+1],m[o+2],0),y=SIMD4(m[o+4],m[o+5],m[o+6],0),z=SIMD4(m[o+8],m[o+9],m[o+10],0),w=SIMD4(m[o+12],m[o+13],m[o+14],0)
                let long=max((x*x).sum(),(y*y).sum(),(z*z).sum());if long==0 {continue}
                let q=mesh.binds[i],p=x*q.x+y*q.y+z*q.z+w,r=mesh.reach[i]*long.squareRoot()*1.02
                let c=SIMD2(p.x,(p.y-Marmot.center)*b-p.z*a)
                lo=pointwiseMin(lo,c-r);hi=pointwiseMax(hi,c+r)
            }
        }
        lo=(lo-0.07+shift)/Marmot.span+0.5;hi=(hi+0.07+shift)/Marmot.span+0.5 // 0...1, y up
        var from=SIMD2(lo.x,1-hi.y),to=SIMD2(hi.x,1-lo.y)
        if shade[4]>0.002 {let c=SIMD2(shade[0],shade[1]),r=SIMD2(shade[2],shade[3])*1.75;from=pointwiseMin(from,c-r);to=pointwiseMax(to,c+r)}
        let n=SIMD2<Float>(Float(size.x),Float(size.y));from=pointwiseMax(from*n-1,.zero);to=pointwiseMin(to*n+2,n)
        guard to.x>from.x+1,to.y>from.y+1 else {return nil}
        let x=Int(from.x),y=Int(from.y);return MTLScissorRect(x:x,y:y,width:Int(to.x)-x,height:Int(to.y)-y)
    }
    // Multisampled colour and depth never leave tile memory, so they take no RAM.
    private func fit(_ size:SIMD2<Int>)->Bool {
        if shape?.width==size.x && shape?.height==size.y {return true}
        func make(_ f:MTLPixelFormat,_ many:Bool)->MTLTexture? {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:f,width:size.x,height:size.y,mipmapped:false)
            d.usage=many ? .renderTarget:[.renderTarget,.shaderRead];d.storageMode=many ? .memoryless:.private
            if many {d.textureType = .type2DMultisample;d.sampleCount=4}
            return device.makeTexture(descriptor:d)
        }
        shape=make(.bgra8Unorm,false);samples=make(.bgra8Unorm,true);deep=make(.depth32Float,true)
        return shape != nil && samples != nil && deep != nil
    }
    // The drawable is asked for last, so the main thread never holds one while it works.
    func encode(_ size:SIMD2<Int>,_ into:()->MTLTexture?)->MTLCommandBuffer? {
        if last?.status == .error {gpuError=true;return nil}
        guard let mesh,mesh.species==species[coat],fit(size),let shape,let cmd=queue.makeCommandBuffer() else {return nil}
        let pass=MTLRenderPassDescriptor(),color=pass.colorAttachments[0]!
        color.texture=samples;color.resolveTexture=shape;color.clearColor=MTLClearColorMake(0,0,0,0);color.loadAction = .clear;color.storeAction = .multisampleResolve
        pass.depthAttachment.texture=deep;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.clearDepth=1;pass.depthAttachment.storeAction = .dontCare
        guard let e=cmd.makeRenderCommandEncoder(descriptor:pass) else {return nil}
        var view=SIMD4<Float>(0,sin(Marmot.tilt),Marmot.center,cos(Marmot.tilt)),place=SIMD4<Float>(lowHalf:2/Marmot.span,highHalf:2*shift/Marmot.span)
        var shade=shadow;shade[0]+=shift.x/Marmot.span.x;shade[1]-=shift.y/Marmot.span.y
        e.setRenderPipelineState(body);e.setDepthStencilState(depth);e.setVertexBuffer(mesh.vertices,offset:0,index:0)
        joints.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:1)}
        e.setVertexBytes(&view,length:16,index:2);e.setVertexBytes(&place,length:16,index:3);e.setFragmentBytes(&view,length:16,index:1)
        palettes[coat].withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:0)}
        // Neighbouring visible parts share one draw call.
        var start=0,end=0
        func flush(){if end>start {e.drawIndexedPrimitives(type:.triangle,indexCount:end-start,indexType:.uint16,indexBuffer:mesh.indices,indexBufferOffset:start*2)}}
        for p in mesh.parts {
            if p.coat>0 && p.coat != coat+1 {continue}
            if p.joint>=0 {let o=p.joint*16;if joints[o]==0 && joints[o+1]==0 && joints[o+2]==0 {continue}}
            if p.start != end {flush();start=p.start}
            end=p.start+p.count
        }
        flush();e.endEncoding()
        guard let target=into() else {return nil}
        let post=MTLRenderPassDescriptor(),out=post.colorAttachments[0]!
        out.texture=target;out.loadAction = .clear;out.clearColor=MTLClearColorMake(0,0,0,0);out.storeAction = .store
        guard let f=cmd.makeRenderCommandEncoder(descriptor:post) else {return nil}
        if let r=box(mesh,size,shade) {
            f.setScissorRect(r);f.setRenderPipelineState(finish);f.setFragmentTexture(shape,index:0)
            let u:[Float]=[0.062/Marmot.span.x,0.062/Marmot.span.y]+shade
            u.withUnsafeBytes{f.setFragmentBytes($0.baseAddress!,length:$0.count,index:0)}
            f.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3)
        }
        f.endEncoding();last=cmd;submitted+=1
        return cmd
    }
    // One real frame, read back for the self test.
    func snapshot(_ tall:Int=384)->NSBitmapImageRep? {
        let wide=tall*5/4,size=SIMD2(wide,tall)
        let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm,width:wide,height:tall,mipmapped:false);d.usage = .renderTarget;d.storageMode = .shared
        guard let out=device.makeTexture(descriptor:d),let b=encode(size,{out}) else {return nil}
        b.commit();b.waitUntilCompleted();guard b.status == .completed else {return nil}
        let r=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:wide,pixelsHigh:tall,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:4*wide,bitsPerPixel:32)!,p=r.bitmapData!
        out.getBytes(p,bytesPerRow:4*wide,from:MTLRegionMake2D(0,0,wide,tall),mipmapLevel:0)
        var covered=0
        for j in stride(from:0,to:wide*tall*4,by:4) {let b=p[j];p[j]=p[j+2];p[j+2]=b;if p[j+3]>200 {covered+=1}}
        return covered>wide*tall/75 && covered<wide*tall/2 ? r:nil
    }
}

// One still, transparent window per screen holds the pet and the pointer mark as layers. Moving a window costs a
// round trip to the window manager on every frame; moving a layer does not, and both layers always move together.
final class Stage:NSView {
    static let markSize=13.0
    let marmot:Marmot, picture=CAMetalLayer(), mark=CALayer()
    private var lost=0
    var shown=false {didSet {layer?.isHidden = !shown}}
    override var isOpaque:Bool {false}
    init(_ m:Marmot) {
        marmot=m;super.init(frame:.zero)
        picture.device=m.device;picture.pixelFormat = .bgra8Unorm;picture.isOpaque=false;picture.framebufferOnly=true
        // Marks the exact click location, always drawn on the real pointer position.
        mark.backgroundColor=CGColor(srgbRed:0.17,green:0.10,blue:0.08,alpha:1);mark.borderColor=CGColor(srgbRed:1,green:0.99,blue:0.96,alpha:1)
        mark.bounds=CGRect(x:0,y:0,width:Stage.markSize-2,height:Stage.markSize-2);mark.borderWidth=2;mark.cornerRadius=(Stage.markSize-2)/2;mark.isHidden=true
        let still:[String:CAAction]=["position":NSNull(),"bounds":NSNull(),"opacity":NSNull(),"hidden":NSNull(),"contents":NSNull(),"contentsScale":NSNull()]
        picture.actions=still;mark.actions=still
        let root=CALayer();root.actions=still;root.isHidden=true;root.addSublayer(picture);root.addSublayer(mark)
        layer=root;wantsLayer=true;layerContentsRedrawPolicy = .never
    }
    required init(coder:NSCoder) {fatalError()}
    func fit(_ size:CGSize,_ scale:Double) {
        picture.bounds=CGRect(origin:.zero,size:size);picture.contentsScale=scale;mark.contentsScale=scale
        picture.drawableSize=CGSize(width:(size.width*scale).rounded(),height:(size.height*scale).rounded())
    }
    func draw() {
        let size=SIMD2(Int(picture.drawableSize.width),Int(picture.drawableSize.height))
        var d:CAMetalDrawable?
        guard let c=marmot.encode(size,{d=self.picture.nextDrawable();return d?.texture}),let f=d else {
            lost+=1;if lost>=15 {marmot.gpuError=true} // gives the system arrow back
            return
        }
        lost=0
        c.present(f);c.commit()
    }
}
func overlay(_ view:NSView)->NSPanel {
    let w=NSPanel(contentRect:CGRect(x:0,y:0,width:100,height:100),styleMask:[.borderless,.nonactivatingPanel],backing:.buffered,defer:false)
    w.contentView=view;w.level=NSWindow.Level(rawValue:Int(CGWindowLevelForKey(.cursorWindow))-1)
    w.collectionBehavior=[.canJoinAllSpaces,.stationary,.ignoresCycle,.fullScreenAuxiliary]
    w.isOpaque=false;w.backgroundColor = .clear;w.hasShadow=false;w.isReleasedWhenClosed=false;w.ignoresMouseEvents=true;w.hidesOnDeactivate=false;w.isMovable=false;w.animationBehavior = .none
    return w
}
