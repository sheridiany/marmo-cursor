import AppKit

final class App:NSObject,NSApplicationDelegate,NSMenuDelegate {
    let marmot:Marmot, stage:Stage, panel:NSPanel, cursor=CursorLease(), menu=NSMenu(), prefs=UserDefaults.standard
    let portraits=Portraits()
    var soundLevel=2
    let sizes=[("迷你",60.0),("标准",84.0),("大号",112.0),("超大",144.0)]
    var moves:[(String,String)] {
        let coat=marmot.coat
        let actions=[("tap","拍爪"),("scream","尖叫"),("dig","钻洞"),("hop","蹦跳"),("munch","啃饼干"),("cute","撒娇"),("type","敲键盘"),("talk","碎碎念"),("dance","摇摆"),("wave","招手"),("look","放哨"),("scratch","挠肚皮"),("dizzy","转晕"),("sleep","打盹"),("sniff","闻一闻"),("yawn","打哈欠"),("startle","惊醒"),("stir","揉揉眼")]
        return actions.map { item in
            let key=coat<8 && item.0=="scream" ? "trick":item.0
            return (key,marmot.script.evaluateScript("Kit.label('\(key)',\(coat))")?.toString() ?? item.1)
        }
    }
    let testing=CommandLine.arguments.contains("--check")
    var item:NSStatusItem!, shortcut:Shortcut?, link:CADisplayLink?, monitor:Any?, voices=[String:NSSound](), signals=[DispatchSourceSignal]()
    var size=1, sound=false, replace=true, naps=true, paused=false, away=Set<String>(), menuOpen=false, failed=false
    var activity=Activity(), keys=true, mic=true
    lazy var updater=Updater(prefs){NSApp.terminate(nil)}
    var fallback=false, fresh=true, action="", beat=Beat()
    var last=0.0, checkAt=0.0, retryAt=0.0, wheel=0.0,scroll=100.0, missed=0, retries=0, pace=[Double](), point=CGPoint(x:-1e4,y:0)
    var area=CGRect.null, scale=2.0, rate:Float=0, stir:Any?, lag=SIMD2<Double>()
    var active:Bool {!paused && away.isEmpty && !menuOpen && !failed}
    var height:Double {sizes[size].1}
    var visible:Bool {panel.isVisible && stage.shown}
    var marked:Bool {visible && !stage.mark.isHidden}
    func now()->Double {ProcessInfo.processInfo.systemUptime}

    override init() {
        marmot=try! Marmot();stage=Stage(marmot);panel=overlay(stage)
        super.init()
    }
    func applicationDidFinishLaunching(_ n:Notification) {
        prefs.register(defaults:["coat":0,"size":1,"replace":true,"sound":false,"voiceLevel":2,"naps":true,"keys":true,"mic":true])
        if !testing {
            let saved=prefs.object(forKey:"companion") as? Int ?? (prefs.integer(forKey:"coat")==9 ? 4:8+min(7,max(0,prefs.integer(forKey:"coat"))))
            marmot.coat=marmot.names.indices.contains(saved) ? saved:8;size=min(3,max(0,prefs.integer(forKey:"size")))
            keys=prefs.bool(forKey:"keys");mic=prefs.bool(forKey:"mic")
            soundLevel=max(1,min(3,prefs.integer(forKey:"voiceLevel")))
            sound=prefs.bool(forKey:"sound");replace=prefs.bool(forKey:"replace");naps=prefs.bool(forKey:"naps")
        }
        item=NSStatusBar.system.statusItem(withLength:NSStatusItem.squareLength)
        item.menu=menu;menu.delegate=self
        shortcut=Shortcut{[weak self] in self?.togglePause()}
        rebuild()
        let ws=NSWorkspace.shared.notificationCenter
        // Three separate reasons to be away; he returns only when all of them are over.
        for (why,off,on) in [("system",NSWorkspace.willSleepNotification,NSWorkspace.didWakeNotification),("screen",NSWorkspace.screensDidSleepNotification,NSWorkspace.screensDidWakeNotification),("session",NSWorkspace.sessionDidResignActiveNotification,NSWorkspace.sessionDidBecomeActiveNotification)] {
            _=ws.addObserver(forName:off,object:nil,queue:.main){[weak self] _ in self?.suspend(why)}
            _=ws.addObserver(forName:on,object:nil,queue:.main){[weak self] _ in self?.wake(why)}
        }
        for animal in ["marmot","penguin","corgi"] {
            for event in ["wave","cute","call","dig"] {
                let n=animal+"-"+event
                if let u=Bundle.main.url(forResource:n,withExtension:"wav") {voices[n]=NSSound(contentsOf:u,byReference:false)}
            }
        }
        // Observes mouse events only; clicks always reach the app underneath.
        monitor=NSEvent.addGlobalMonitorForEvents(matching:[.leftMouseDown,.rightMouseDown,.otherMouseDown,.scrollWheel]){[weak self] e in
            guard let self,self.active else {return}
            switch e.type {
            case .leftMouseDown:self.action=e.clickCount==2 ? "double":"tap"
            case .rightMouseDown:self.action="dig"
            case .otherMouseDown:self.action="wave"
            case .scrollWheel:
                if self.action.isEmpty && self.now()-self.wheel>0.78 && e.momentumPhase.isEmpty && !["dig","scream","trick","tap"].contains(self.beat.kind) {
                    self.wheel=self.now();self.action="scroll"
                    self.scroll=Double(hypot(e.scrollingDeltaY,e.scrollingDeltaX))*(e.hasPreciseScrollingDeltas ? 6:25)*(e.scrollingDeltaY>0 ? -1:1)
                }
            default:break
            }
            if !self.action.isEmpty {self.hurry()}
        }
        NotificationCenter.default.addObserver(forName:NSApplication.didChangeScreenParametersNotification,object:nil,queue:.main){[weak self] _ in self?.area = .null}
        for s in [SIGINT,SIGTERM,SIGHUP] {signal(s,SIG_IGN);let d=DispatchSource.makeSignalSource(signal:s,queue:.main);d.setEventHandler{NSApp.terminate(nil)};d.resume();signals.append(d)}
        if testing {runChecks()} else {action="hop";start();updater.start()}
    }
    func applicationShouldHandleReopen(_ s:NSApplication,hasVisibleWindows f:Bool)->Bool {item.button?.performClick(nil);return false}
    func suspend(_ why:String) {away.insert(why);stop()}
    func wake(_ why:String) {away.remove(why);start()}
    // Keeps trying until the arrow is back, unless he took over again meanwhile.
    func restoreCursor() {
        cursor.release()
        if !cursor.held {stage.mark.isHidden=true;return}
        DispatchQueue.main.asyncAfter(deadline:.now()+0.1){[weak self] in guard let self,!self.active || !self.replace else {return};self.restoreCursor()}
    }
    func stop() {
        link?.invalidate();link=nil;pacing(0);restoreCursor()
        stage.shown=false;voices.values.forEach{$0.stop()}
    }
    func start() {
        guard active,link==nil else {return}
        activity=Activity()
        fresh=true;stage.mark.opacity=1;last=0;area = .null;fallback=false;missed=0;retries=0;retryAt=0;point=CGPoint(x:-1e4,y:0)
        settle(NSEvent.mouseLocation);stage.shown=true
        // The window stays for good and only its layers hide. Whenever a window comes or goes under the pointer, the
        // window server shows the arrow again, sometimes just after it was hidden.
        if !panel.isVisible {panel.orderFrontRegardless()}
        let l=stage.displayLink(target:self,selector:#selector(refresh(_:)));link=l;pacing(120);l.add(to:.main,forMode:.common);tick(now())
        guard active else {return}
        if replace { // the replacement marker is on screen before the arrow disappears
            stage.mark.isHidden=false;CATransaction.flush()
            if cursor.acquire() {checkAt=now()+0.1} else {fallback=true;stage.mark.isHidden=true}
        }
    }
    func watchCursor(_ t:Double) {
        if cursor.held && t>checkAt {
            checkAt=t+0.35;if !panel.isVisible {panel.orderFrontRegardless()}
            missed=cursor.arrowVisible || !panel.isVisible ? missed+1:0;if missed==0 {retries=0}
            if missed==1 && panel.isVisible {cursor.release();cursor.acquire();checkAt=t+0.1} // hide it again at once
            if missed>=3 {cursor.release();if !cursor.held {stage.mark.isHidden=true};fallback=true;retryAt=t+min(12,Double(retries)*1.8);missed=0}
        }
        if replace && fallback && !cursor.held && t>=retryAt {
            stage.mark.isHidden=false;if cursor.acquire() {checkAt=t+0.22;fallback=false} else {stage.mark.isHidden=true;retryAt=t+20};retries+=1
        }
    }
    // Full display rate while anything moves, 30 when he only breathes, 15 asleep (rig.js decides, see calm()). The display link itself
    // slows down, so a quiet pet does not wake the processor. The first pointer event brings the full rate back.
    func pacing(_ hz:Float) {
        guard hz != rate else {return}
        rate=hz
        if hz>0 {link?.preferredFrameRateRange=hz>30 ? CAFrameRateRange(minimum:60,maximum:120,preferred:120):CAFrameRateRange(minimum:hz*0.6,maximum:hz*1.2,preferred:hz)}
        if hz==0 || hz>30 {if let stir {NSEvent.removeMonitor(stir)};stir=nil}
        else if stir==nil {stir=NSEvent.addGlobalMonitorForEvents(matching:[.mouseMoved,.leftMouseDragged,.rightMouseDragged,.otherMouseDragged]){[weak self] _ in self?.hurry()}}
    }
    func hurry() {
        guard active,link != nil,rate<=30 else {return}
        // The last quiet frame was timed up to 1/15 s ahead. Start from now, or this one would be skipped.
        pacing(120);last=now()-1/120.0;tick(now())
    }
    // Time the pose for the moment it will be seen, not for whenever this callback got to run.
    @objc func refresh(_ l:CADisplayLink) {tick(l.targetTimestamp)}
    func tick(_ t:Double) {
        guard active,fresh || t>last else {return}
        let p=NSEvent.mouseLocation,moved=p != point
        point=p
        watchCursor(t)
        settle(p)
        if moved {stage.mark.position=CGPoint(x:p.x-area.minX,y:p.y-area.minY)}
        // A click or a move on a quiet frame must start at wind-up, not halfway down.
        let dt=fresh ? 1/60.0:rate<=30 && (moved || !action.isEmpty) ? min(t-last,1/60.0):t-last
        if !testing {activity.sample(t,keys:keys,mic:mic)}
        // Poll button state so releasing over another app cannot leave a paw latched.
        let held=(NSEvent.pressedMouseButtons & 1) != 0
        let margin=(area.maxX-p.x)/height
        let side=margin<0.80 ? -1:margin<0.95 ? 0:1
        guard let r=marmot.step(p,dt,height,action,fresh,naps,activity.typing,activity.talking,held:held,side:side,scroll:scroll,clearance:(area.maxY-p.y)/height,strike:activity.strike) else {failed=true;stop();rebuild();return}
        beat=r;action="";if testing {pace.append(dt)}
        if sound && !r.sound.isEmpty {playVoice(r.sound)}
        place(p,r,dt,fresh)
        fresh=false;last=t
        let marker=1-0.95*r.contact
        if abs(Double(stage.mark.opacity)-marker)>0.004 {stage.mark.opacity=Float(marker)}
        stage.draw()
        pacing(moved || held ? 120:[120,30,15][r.calm])
    }
    // The window covers the screen the pointer is on and only moves when the pointer changes screens.
    func settle(_ p:CGPoint) {
        guard !NSMouseInRect(p,area,false) else {return}
        let screen=NSScreen.screens.first{NSMouseInRect(p,$0.frame,false)} ?? NSScreen.main
        let next=screen?.frame ?? CGRect(x:p.x-1000,y:p.y-1000,width:2000,height:2000)
        if next==area {return}
        area=next;scale=Double(screen?.backingScaleFactor ?? 2)
        panel.setFrame(area,display:false);checkAt=min(checkAt,now()+0.05)
        stage.fit(CGSize(width:ceil(Double(Marmot.span.x)*height/2),height:ceil(Double(Marmot.span.y)*height/2)),scale)
        stage.mark.position=CGPoint(x:p.x-area.minX,y:p.y-area.minY)
    }
    // The feet or the paw belong exactly on the pointer. A layer moves on the next screen refresh, but a new picture
    // needs up to three, so an anchor that moves the layer makes the paw slide. The layer only follows the pointer
    // and a slow average of the anchor. The picture itself carries the rest.
    func place(_ p:CGPoint,_ r:Beat,_ dt:Double,_ reset:Bool) {
        let unit=height/2,s=Double(sin(Marmot.tilt)),c=Double(cos(Marmot.tilt))
        let want=SIMD2(-Double(r.toe.x),Double(r.toe.y)*s+Double(Marmot.center)*c),room=SIMD2(1.1,0.18)
        lag=reset ? want:lag+(want-lag)*(1-exp(-dt/0.35))
        lag=pointwiseMin(want+room,pointwiseMax(want-room,lag))
        let size=stage.picture.bounds.size,at=CGPoint(x:p.x-area.minX,y:p.y-area.minY)
        let x=((at.x+lag.x*unit-size.width/2)*scale).rounded()/scale+size.width/2,y=((at.y+lag.y*unit-size.height/2)*scale).rounded()/scale+size.height/2
        stage.picture.position=CGPoint(x:x,y:y)
        // Measured from the rounded position, so the paw never jitters by a pixel.
        marmot.shift=SIMD2<Float>(Float(want.x-(x-at.x)/unit),Float(want.y-(y-at.y)/unit))
    }
    func menuWillOpen(_ m:NSMenu) {menuOpen=true;stop();rebuild()}
    func menuDidClose(_ m:NSMenu) {
        menuOpen=false
        DispatchQueue.main.async{[weak self] in self?.start();self?.refreshBadge()}
    }
    @objc func togglePause() {if failed {failed=false;marmot.gpuError=false;paused=false}else{paused.toggle()};stop();start();refreshBadge()}
    @objc func toggleReplace() {replace.toggle();if !testing {prefs.set(replace,forKey:"replace")};stop();start()}
    @objc func pickCoat(_ i:NSMenuItem) {marmot.coat=i.tag;if !testing {prefs.set(i.tag,forKey:"companion")};refreshBadge();action="wave"}
    @objc func pickSize(_ i:NSMenuItem) {size=i.tag;if !testing {prefs.set(size,forKey:"size")};action="hop"}
    @objc func demo(_ i:NSMenuItem) {paused=false;action=moves[i.tag].0}
    @objc func toggleKeys() {keys.toggle();prefs.set(keys,forKey:"keys")}
    @objc func toggleMic() {mic.toggle();prefs.set(mic,forKey:"mic")}
    @objc func toggleNaps() {naps.toggle();prefs.set(naps,forKey:"naps")}
    @objc func playroom() {if let u=Bundle.main.url(forResource:"play",withExtension:"html") {NSWorkspace.shared.open(u)}}
    @objc func quit() {NSApp.terminate(nil)}
    func applicationWillTerminate(_ n:Notification) {stop();if let monitor {NSEvent.removeMonitor(monitor)};shortcut=nil}

    func renderAll(_ check:(String,Bool)->Void) {
        let dir=ProcessInfo.processInfo.environment["MARMO_RENDER"]
        let saved=marmot.coat
        defer {marmot.coat=saved}
        for coat in marmot.names.indices {
        marmot.coat=coat
        for (k,_) in moves + [("typing",""),("talking",""),("both","")] {
            let typing=k=="typing" || k=="both", talking=k=="talking" || k=="both"
            _=marmot.step(.zero,0.016,96,"",true,false);for i in 0..<(k=="tap" ? 10:talking ? 31 : 34) {_=marmot.step(.zero,1/60.0,96,i==0 && !typing && !talking ? k:"",false,false,typing,talking)}
            let r=marmot.snapshot();check("Metal renders "+marmot.names[coat]+k,r != nil)
            if let dir {try? r?.representation(using:.png,properties:[:])?.write(to:URL(fileURLWithPath:dir).appendingPathComponent((coat==0 ? "":String(coat)+"-")+k+".png"))}
        }
        }
    }
    // Short self test. Needs a visible system arrow, always hands it back.
    func runChecks() {
        var bad=0
        func check(_ s:String,_ ok:Bool) {print(ok ? "PASS":"FAIL",s);if !ok {bad+=1}}
        if !cursor.arrowVisible {print("SKIP: another app is hiding the arrow, most do while you type. Leave the keyboard alone and run this again.");exit(3)}
        check("system arrow visible before start",cursor.arrowVisible);check("hot key registered",shortcut?.ref != nil);check("mouse monitor",monitor != nil)
        let a=Activity();a.update(2,1);a.update(3,2);let lone=a.typing;a.update(4,2.2);let burst=a.typing;a.update(4,3.2);let rest=a.typing;a.update(7,4);a.sample(4.01,keys:false,mic:false)
        check("typing: one key no, two keys yes, rests, switch turns it off",!lone && burst && !rest && !a.typing)
        check("12 local animal clips",voices.count==12 && voices.values.allSatisfy{$0.duration>0.25 && $0.duration<2.1})
        let saved=marmot.coat
        let faces=marmot.names.indices.compactMap{portraits.icon($0)?.tiffRepresentation}
        check("16 distinct portraits",Set(faces).count==16)
        var choices=true
        for i in marmot.names.indices {
            let row=NSMenuItem();row.tag=i;pickCoat(row);rebuild()
            let coats=menu.items.first{$0.title=="伙伴与配色"}?.submenu?.items.filter{$0.action != nil} ?? []
            choices = choices && coats.count==16 && coats.filter{$0.state == .on}.map{$0.tag}==[i]
            choices = choices && item.button?.toolTip?.contains(marmot.names[i])==true && voices[voiceKey(2)] != nil
        }
        check("menu follows every coat and species",choices)
        check("menu commands have symbols",menu.items.filter{$0.action != nil || $0.submenu != nil}.allSatisfy{$0.image != nil})
        marmot.coat=saved;action="";rebuild()
        check("window lets clicks through",panel.ignoresMouseEvents)
        renderAll(check)
        for coat in [8,0,4] {
            marmot.coat=coat
            var contact=false
            for frame in 0..<36 {
                let result=marmot.step(CGPoint(x:frame*3,y:0),1.0/60,84,frame==0 ? "tap":"",frame==0,false,held:true)
                if frame==35 {contact=result?.kind=="tap" && (result?.contact ?? 0)>0.97}
            }
            check("native tap and hold "+marmot.names[coat],contact)
            for _ in 0..<30 {_=marmot.step(.zero,1.0/60,84,"",false,false)}
            let up=marmot.step(.zero,1.0/60,84,"",false,false)
            check("native release "+marmot.names[coat],up?.kind=="follow" && up?.contact==0)
        }
        marmot.coat=8
        start()
        var bed=CGPoint.zero
        let steps:[()->Void]=[
            {[self] in check("marmot and marker on screen",visible && marked && marmot.submitted>0);check("arrow hidden from background",cursor.held && !cursor.arrowVisible && !NSApp.isActive)
                check("marker on the real pointer",abs(stage.mark.position.x+area.minX-point.x)<=1 && abs(stage.mark.position.y+area.minY-point.y)<=1);togglePause()},
            {[self] in check("pause restores arrow",cursor.arrowVisible && !visible && !marked);togglePause()},
            {[self] in check("resume hides arrow",cursor.held && !cursor.arrowVisible);toggleReplace()},
            {[self] in check("companion mode keeps arrow",cursor.arrowVisible && !marked && visible);toggleReplace()},
            {[self] in check("replace again",cursor.held && !cursor.arrowVisible);menuWillOpen(menu)},
            {[self] in check("menu shows arrow",cursor.arrowVisible && !marked);menuDidClose(menu)},
            {[self] in check("menu closed hides arrow",cursor.held && !cursor.arrowVisible);suspend("system");suspend("screen")},
            {[self] in check("system sleep restores arrow",cursor.arrowVisible && !cursor.held);wake("screen");check("stays away until every reason ends",cursor.arrowVisible && link==nil);wake("system")},
            {[self] in check("wake hides arrow",cursor.held && !cursor.arrowVisible);panel.orderOut(nil);panel.orderFrontRegardless()},{},
            {[self] in check("arrow stays hidden when a window comes and goes",cursor.held && !cursor.arrowVisible)},
            {[self] in for _ in 0..<5 {togglePause();togglePause()}},{},
            {[self] in check("quick pauses leave no arrow behind",cursor.held && !cursor.arrowVisible && visible);action="sleep";bed=NSEvent.mouseLocation},{},{},{},{},{},{},
            {[self] in if beat.kind != "sleep" && point != bed {print("SKIP asleep checks: the pointer moved");return}
                check("asleep at a low frame rate",beat.kind=="sleep" && rate==15)
                action="tap";hurry();check("a click on a sleeper lands on the very next frame",beat.kind=="tap" && beat.age<0.02 && rate==120)},
            {[self] in pace=[];action="dance"},{},{},{},{},{},{},{},
            {[self] in let v=pace.dropFirst(3).sorted(),hz=Double(panel.screen?.maximumFramesPerSecond ?? 60) // two seconds of dancing at full rate
                let mid=v[v.count/2]*1000,late=v[v.count*99/100]*1000;print("      display",hz,"Hz, frames",v.count,String(format:"median %.1f ms, p99 %.1f ms",mid,late))
                check("smooth on the real desktop",mid<1100/min(hz,120)+0.5 && late<34);stop()},
            {[self] in check("quit restores arrow",cursor.arrowVisible && !cursor.held);print("FAILURES",bad);fflush(stdout);exit(bad>0 ? 2:0)}]
        for (i,s) in steps.enumerated() {DispatchQueue.main.asyncAfter(deadline:.now()+Double(i+1)*0.3){s()}}
    }
}
if let i=CommandLine.arguments.firstIndex(of:"--update"),CommandLine.arguments.count>i+2 {Update.command(Array(CommandLine.arguments[(i+1)...]))}
let app=NSApplication.shared
if CommandLine.arguments.contains("--render") {var bad=0;App().renderAll{print($1 ? "PASS":"FAIL",$0);if !$1 {bad+=1}};exit(bad>0 ? 2:0)} // GPU only, never touches the cursor
app.setActivationPolicy(.accessory)
if let id=Bundle.main.bundleIdentifier,NSRunningApplication.runningApplications(withBundleIdentifier:id).contains(where:{$0.processIdentifier != getpid()}) {print("Marmo is already running.");exit(1)}
let delegate=App()
app.delegate=delegate
app.run()
