import AppKit
import MetalKit
import JavaScriptCore

struct Beat { var kind="follow", toe=CGPoint.zero, sound="", idle=0.0, contact=0.0 }

// JavaScriptCore runs the same rig.js as the playground. Joint matrices live in
// one shared typed array, so no numbers are boxed on the way to the GPU.
final class Marmot {
    static let span:Float=4.0, center:Float=1.33, tilt:Float=0.29
    let device:MTLDevice, queue:MTLCommandQueue
    let body,finish:MTLRenderPipelineState, depth:MTLDepthStencilState
    let meshes:[(MTLBuffer,MTLBuffer,Int)], species:[Int]
    let script=JSContext()!, frame,shade,matrices:JSValue
    let names:[String], palettes:[[Float]]
    var coat=0, joints=[Float](repeating:0,count:960), shadow=[Float](repeating:0,count:5)
    var texture:MTLTexture?, gpuError=false, submitted=0

    init() throws {
        func url(_ n:String,_ e:String)->URL {Bundle.main.url(forResource:n,withExtension:e)!}
        device=MTLCreateSystemDefaultDevice()!;queue=device.makeCommandQueue()!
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
        species=script.evaluateScript("MarmoRig.pet")!.toArray() as! [Int]
        meshes=try (0...species.max()!).map { [device] index in
            func buffer(_ name:String) throws -> MTLBuffer {
                let data=try Data(contentsOf:url(name+String(index),"bin"))
                return data.withUnsafeBytes{device.makeBuffer(bytes:$0.baseAddress!,length:data.count)!}
            }
            let indices=try buffer("indices")
            return (try buffer("vertices"),indices,indices.length/4)
        }
        frame=script.evaluateScript("Kit.desktop");shade=script.evaluateScript("Kit.shadow");matrices=script.evaluateScript("Kit.matrices")
        names=script.evaluateScript("MarmoRig.names")!.toArray() as! [String]
        palettes=(script.evaluateScript("MarmoRig.palettes.map(p=>p.flatMap(s=>[0,2,4].map(i=>parseInt(s.slice(i,i+2),16)/255).concat(1)))")!.toArray() as! [[NSNumber]]).map{$0.map(\.floatValue)}
    }
    // Copies the pose that rig.js has just solved.
    func fetch() {
        let c=script.jsGlobalContextRef!
        if let p=JSObjectGetTypedArrayBytesPtr(c,matrices.jsValueRef,nil) {joints.withUnsafeMutableBytes{$0.baseAddress!.copyMemory(from:p,byteCount:3840)}}
        if let s=shade.call(withArguments:[])?.toArray() as? [NSNumber],s.count==5 { // world x,z, radii, strength
            let v=s.map(\.floatValue),k=Marmot.span,sn=sin(Marmot.tilt),cs=cos(Marmot.tilt)
            shadow=[0.5+v[0]/k,0.5+(Marmot.center*cs+v[1]*sn)/k,v[2]/k,v[3]/k,v[4]]
        }
    }
    func step(_ p:CGPoint,_ dt:Double,_ h:Double,_ action:String,_ reset:Bool,_ naps:Bool,_ typing:Bool=false,_ talking:Bool=false,held:Bool=false,side:Int=1,scroll:Double=100,clearance:Double=2)->Beat? {
        guard !gpuError,let a=frame.call(withArguments:[p.x,-p.y,dt,h,action,reset,naps,typing,talking,coat,held,side,scroll,clearance]),a.isArray,
              let kind=a.atIndex(0)?.toString(),let x=a.atIndex(1)?.toDouble(),let z=a.atIndex(2)?.toDouble(),x.isFinite,z.isFinite else {return nil}
        fetch()
        return Beat(kind:kind,toe:CGPoint(x:x,y:z),sound:a.atIndex(3)?.toString() ?? "",idle:a.atIndex(4)?.toDouble() ?? 0,contact:a.atIndex(5)?.toDouble() ?? 0)
    }
    func encode(_ pass:MTLRenderPassDescriptor)->MTLCommandBuffer? {
        guard let target=pass.colorAttachments[0].resolveTexture,let cmd=queue.makeCommandBuffer() else {return nil}
        if texture?.width != target.width || texture?.height != target.height {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm,width:target.width,height:target.height,mipmapped:false)
            d.storageMode = .private;d.usage=[.renderTarget,.shaderRead];texture=device.makeTexture(descriptor:d)
        }
        guard let texture else {return nil}
        pass.colorAttachments[0].resolveTexture=texture
        guard let e=cmd.makeRenderCommandEncoder(descriptor:pass) else {return nil}
        var view=SIMD4<Float>(2/Marmot.span,sin(Marmot.tilt),Marmot.center,cos(Marmot.tilt))
        let (vertices,indices,count)=meshes[species[coat]]
        e.setRenderPipelineState(body);e.setDepthStencilState(depth);e.setVertexBuffer(vertices,offset:0,index:0)
        joints.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:1)}
        var worn=Float(coat+1);e.setVertexBytes(&worn,length:4,index:3);e.setVertexBytes(&view,length:16,index:2);e.setFragmentBytes(&view,length:16,index:1)
        palettes[coat].withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:0)}
        e.drawIndexedPrimitives(type:.triangle,indexCount:count,indexType:.uint32,indexBuffer:indices,indexBufferOffset:0);e.endEncoding()
        let post=MTLRenderPassDescriptor();post.colorAttachments[0].texture=target;post.colorAttachments[0].loadAction = .dontCare;post.colorAttachments[0].storeAction = .store
        guard let f=cmd.makeRenderCommandEncoder(descriptor:post) else {return nil}
        f.setRenderPipelineState(finish);f.setFragmentTexture(texture,index:0)
        let u:[Float]=[0.062/Marmot.span]+shadow
        u.withUnsafeBytes{f.setFragmentBytes($0.baseAddress!,length:$0.count,index:0)}
        f.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3);f.endEncoding()
        return cmd
    }
    // One real 4x MSAA frame, read back for the self test and menu icons.
    func snapshot(_ size:Int=384)->NSBitmapImageRep? {
        func make(_ f:MTLPixelFormat,_ many:Bool)->MTLTexture {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:f,width:size,height:size,mipmapped:false);d.usage = .renderTarget
            if many {d.sampleCount=4;d.textureType = .type2DMultisample;d.storageMode = .private} else {d.storageMode = .shared}
            return device.makeTexture(descriptor:d)!
        }
        let d=MTLRenderPassDescriptor(),out=make(.bgra8Unorm,false),c=d.colorAttachments[0]!
        c.texture=make(.bgra8Unorm,true);c.resolveTexture=out;c.clearColor=MTLClearColorMake(0,0,0,0);c.loadAction = .clear;c.storeAction = .multisampleResolve
        d.depthAttachment.texture=make(.depth32Float,true);d.depthAttachment.loadAction = .clear;d.depthAttachment.clearDepth=1
        guard let b=encode(d) else {return nil}
        b.commit();b.waitUntilCompleted();guard b.status == .completed else {return nil}
        let r=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:size,pixelsHigh:size,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:4*size,bitsPerPixel:32)!,p=r.bitmapData!
        out.getBytes(p,bytesPerRow:4*size,from:MTLRegionMake2D(0,0,size,size),mipmapLevel:0)
        var covered=0
        for j in stride(from:0,to:size*size*4,by:4) {let b=p[j];p[j]=p[j+2];p[j+2]=b;if p[j+3]>200 {covered+=1}}
        return covered>size*size/60 && covered<size*size/2 ? r:nil
    }
}

final class MarmotView:MTKView {
    let marmot:Marmot
    private var lost=0
    override var isOpaque:Bool {false}
    init(_ m:Marmot) {
        marmot=m;super.init(frame:NSRect(x:0,y:0,width:100,height:100),device:m.device)
        isPaused=true;enableSetNeedsDisplay=false;colorPixelFormat = .bgra8Unorm;depthStencilPixelFormat = .depth32Float;sampleCount=4
        layer?.isOpaque=false;clearColor=MTLClearColorMake(0,0,0,0)
    }
    required init(coder:NSCoder) {fatalError()}
    override func draw(_ r:CGRect) {
        guard let d=currentRenderPassDescriptor,let f=currentDrawable,let c=marmot.encode(d) else {
            lost+=1;if lost>=15 {marmot.gpuError=true} // gives the system arrow back
            return
        }
        lost=0
        c.addCompletedHandler{[weak self] b in let bad=b.status == .error;DispatchQueue.main.async{if bad {self?.marmot.gpuError=true} else {self?.marmot.submitted+=1}}}
        c.present(f);c.commit()
    }
}
// Marks the exact click location, always drawn on the real pointer position.
final class DotView:NSView {
    override var isOpaque:Bool {false}
    override func draw(_ r:NSRect) {
        let g=NSGraphicsContext.current!.cgContext;g.clear(bounds)
        g.setFillColor(CGColor(srgbRed:1,green:0.99,blue:0.96,alpha:1));g.fillEllipse(in:bounds.insetBy(dx:1,dy:1))
        g.setFillColor(CGColor(srgbRed:0.17,green:0.10,blue:0.08,alpha:1));g.fillEllipse(in:bounds.insetBy(dx:3,dy:3))
    }
}
func overlay(_ view:NSView,size:CGSize,above:Bool=false)->NSPanel {
    let w=NSPanel(contentRect:CGRect(origin:.zero,size:size),styleMask:[.borderless,.nonactivatingPanel],backing:.buffered,defer:false)
    w.contentView=view;w.level=NSWindow.Level(rawValue:Int(CGWindowLevelForKey(.cursorWindow))-(above ? 1:2))
    w.collectionBehavior=[.canJoinAllSpaces,.stationary,.ignoresCycle,.fullScreenAuxiliary]
    w.isOpaque=false;w.backgroundColor = .clear;w.hasShadow=false;w.isReleasedWhenClosed=false;w.ignoresMouseEvents=true;w.hidesOnDeactivate=false;w.isMovable=false;w.animationBehavior = .none
    return w
}
