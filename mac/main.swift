import AppKit

final class App:NSObject,NSApplicationDelegate,NSMenuDelegate {
    let marmot:Marmot, view:MarmotView, panel,dot:NSPanel, cursor=CursorLease(), menu=NSMenu(), prefs=UserDefaults.standard
    let sizes=[("迷你",60.0),("标准",84.0),("大号",112.0),("超大",144.0)]
    var moves:[(String,String)] {
        let coat=marmot.coat
        let actions=[("tap","拍爪"),("scream","尖叫"),("dig","钻洞"),("hop","蹦跳"),("munch","啃饼干"),("cute","撒娇"),("type","敲键盘"),("talk","碎碎念"),("dance","摇摆"),("wave","招手"),("look","放哨"),("scratch","挠肚皮"),("dizzy","转晕"),("sleep","打盹")]
        return actions.map { item in
            let key=coat<8 && item.0=="scream" ? "trick":item.0
            return (key,marmot.script.evaluateScript("Kit.label('\(key)',\(coat))")?.toString() ?? item.1)
        }
    }
    let testing=CommandLine.arguments.contains("--check")
    var item:NSStatusItem!, shortcut:Shortcut?, link:CADisplayLink?, monitor:Any?, voices=[String:NSSound](), signals=[DispatchSourceSignal]()
    var size=1, sound=false, replace=true, naps=true, paused=false, away=Set<String>(), menuOpen=false, failed=false
    var activity=Activity(), keys=true, mic=true
    var fallback=false, fresh=true, action="", beat=Beat()
    var last=0.0, checkAt=0.0, retryAt=0.0, wheel=0.0,scroll=100.0, missed=0, retries=0, pace=[Double](), point=CGPoint(x:-1e4,y:0)
    var active:Bool {!paused && away.isEmpty && !menuOpen && !failed}
    var height:Double {sizes[size].1}
    func now()->Double {ProcessInfo.processInfo.systemUptime}

    override init() {
        marmot=try! Marmot();view=MarmotView(marmot)
        panel=overlay(view,size:CGSize(width:100,height:100));dot=overlay(DotView(frame:.zero),size:CGSize(width:13,height:13),above:true)
        super.init()
    }
    func applicationDidFinishLaunching(_ n:Notification) {
        prefs.register(defaults:["coat":0,"size":1,"replace":true,"sound":false,"naps":true,"keys":true,"mic":true])
        if !testing {
            let saved=prefs.object(forKey:"companion") as? Int ?? (prefs.integer(forKey:"coat")==9 ? 4:8+min(7,max(0,prefs.integer(forKey:"coat"))))
            marmot.coat=marmot.names.indices.contains(saved) ? saved:8;size=min(3,max(0,prefs.integer(forKey:"size")))
            keys=prefs.bool(forKey:"keys");mic=prefs.bool(forKey:"mic")
            sound=prefs.bool(forKey:"sound");replace=prefs.bool(forKey:"replace");naps=prefs.bool(forKey:"naps")
        }
        item=NSStatusBar.system.statusItem(withLength:NSStatusItem.squareLength)
        let icon=NSImage(contentsOf:Bundle.main.url(forResource:"menubar",withExtension:"png")!)!;icon.size=NSSize(width:20,height:20);item.button?.image=icon
        item.menu=menu;menu.delegate=self
        shortcut=Shortcut{[weak self] in self?.togglePause()}
        rebuild()
        let ws=NSWorkspace.shared.notificationCenter
        // Three separate reasons to be away; he returns only when all of them are over.
        for (why,off,on) in [("system",NSWorkspace.willSleepNotification,NSWorkspace.didWakeNotification),("screen",NSWorkspace.screensDidSleepNotification,NSWorkspace.screensDidWakeNotification),("session",NSWorkspace.sessionDidResignActiveNotification,NSWorkspace.sessionDidBecomeActiveNotification)] {
            _=ws.addObserver(forName:off,object:nil,queue:.main){[weak self] _ in self?.suspend(why)}
            _=ws.addObserver(forName:on,object:nil,queue:.main){[weak self] _ in self?.wake(why)}
        }
        for n in ["scream","chirp"] {if let u=Bundle.main.url(forResource:n,withExtension:"wav") {voices[n]=NSSound(contentsOf:u,byReference:false);voices[n]?.volume=0.7}}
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
                    self.scroll=Double(hypot(e.scrollingDeltaY,e.scrollingDeltaX))*(e.hasPreciseScrollingDeltas ? 6:25)
                }
            default:break
            }
        }
        for s in [SIGINT,SIGTERM,SIGHUP] {signal(s,SIG_IGN);let d=DispatchSource.makeSignalSource(signal:s,queue:.main);d.setEventHandler{NSApp.terminate(nil)};d.resume();signals.append(d)}
        if testing {runChecks()} else {action="dig";start()}
    }
    func applicationShouldHandleReopen(_ s:NSApplication,hasVisibleWindows f:Bool)->Bool {item.button?.performClick(nil);return false}
    func suspend(_ why:String) {away.insert(why);stop()}
    func wake(_ why:String) {away.remove(why);start()}
    // Keeps trying until the arrow is back, unless he took over again meanwhile.
    func restoreCursor() {
        cursor.release()
        if !cursor.held {dot.orderOut(nil);return}
        DispatchQueue.main.asyncAfter(deadline:.now()+0.1){[weak self] in guard let self,!self.active || !self.replace else {return};self.restoreCursor()}
    }
    func stop() {
        link?.invalidate();link=nil;restoreCursor()
        panel.orderOut(nil);voices.values.forEach{$0.stop()}
    }
    func start() {
        guard active,link==nil else {return}
        let side=ceil(CGFloat(Marmot.span)*height/2);panel.setContentSize(CGSize(width:side,height:side))
        activity=Activity()
        fresh=true;dot.alphaValue=1;last=0;fallback=false;missed=0;retries=0;retryAt=0;point=CGPoint(x:-1e4,y:0)
        let l=view.displayLink(target:self,selector:#selector(tick));l.preferredFrameRateRange=CAFrameRateRange(minimum:30,maximum:120,preferred:120)
        panel.orderFrontRegardless();link=l;l.add(to:.main,forMode:.common);tick()
        guard active else {return}
        if replace { // the replacement marker is on screen before the arrow disappears
            dot.orderFrontRegardless();dot.displayIfNeeded()
            if cursor.acquire() {checkAt=now()+0.1} else {fallback=true;dot.orderOut(nil)}
        }
    }
    func watchCursor(_ t:Double) {
        if cursor.held && t>checkAt {
            checkAt=t+0.35;if !dot.isVisible {dot.orderFrontRegardless()}
            missed=cursor.arrowVisible || !dot.isVisible ? missed+1:0;if missed==0 {retries=0}
            if missed>=2 {cursor.release();if !cursor.held {dot.orderOut(nil)};fallback=true;retryAt=t+min(12,Double(retries)*1.8);missed=0}
        }
        if replace && fallback && !cursor.held && t>=retryAt {
            dot.orderFrontRegardless();if cursor.acquire() {checkAt=t+0.22;fallback=false} else {dot.orderOut(nil);retryAt=t+20};retries+=1
        }
    }
    @objc func tick() {
        guard active else {return}
        let t=now(),p=NSEvent.mouseLocation,moved=p != point
        if moved {dot.setFrameOrigin(CGPoint(x:p.x-6.5,y:p.y-6.5));point=p}
        watchCursor(t)
        // Full display rate while anything moves, calmer when he only breathes.
        let resting=beat.kind=="sleep" && beat.age>1.4
        let calm=resting || (beat.kind=="follow" && beat.idle>0.8)
        // Keep polling the real pointer at display rate, even during naps.
        // A click on a quiet frame must start at wind-up, not halfway down.
        let speaking=beat.kind=="follow" && activity.talking && !activity.typing
        if !moved && action.isEmpty && !fresh {
            if calm && t-last<(resting ? 1/16.0:1/25.0) {return}
            if speaking && t-last<1/31.0 {return}
        }
        let screen=(NSScreen.screens.first{$0.frame.contains(p)} ?? NSScreen.main)
        let b=screen?.frame ?? CGRect(x:p.x-1000,y:p.y-1000,width:2000,height:2000),px=screen?.backingScaleFactor ?? 2
        let dt=fresh ? 1/60.0:(!action.isEmpty || moved && calm ? min(t-last,1/60.0):t-last)
        if !testing {activity.sample(t,keys:keys,mic:mic)}
        // Poll button state so releasing over another app cannot leave a paw latched.
        let held=(NSEvent.pressedMouseButtons & 1) != 0
        let margin=(b.maxX-p.x)/height
        let side=margin<0.80 ? -1:margin<0.95 ? 0:1
        guard let r=marmot.step(p,dt,height,action,fresh,naps,activity.typing,activity.talking,held:held,side:side,scroll:scroll,clearance:(b.maxY-p.y)/height,strike:activity.strike) else {failed=true;stop();rebuild();return}
        beat=r;action="";if testing {pace.append(dt)}
        if sound,let v=voices[r.sound] {v.stop();v.play()}
        let unit=height/2,s=Double(sin(Marmot.tilt)),c=Double(cos(Marmot.tilt))
        fresh=false;last=t
        let marker=1-0.95*r.contact
        if abs(dot.alphaValue-marker)>0.001 {dot.alphaValue=marker}
        let ground=p.y+r.toe.y*s*unit
        let x=p.x-r.toe.x*unit,y=ground+Double(Marmot.center)*c*unit,f=panel.frame
        let origin=CGPoint(x:((x-f.width/2)*px).rounded()/px,y:((y-f.height/2)*px).rounded()/px)
        if f.origin != origin {panel.setFrameOrigin(origin)}
        if !panel.isVisible {panel.orderFrontRegardless()}
        view.draw()
    }
    func menuWillOpen(_ m:NSMenu) {menuOpen=true;stop();rebuild()}
    func menuDidClose(_ m:NSMenu) {menuOpen=false;DispatchQueue.main.async{[weak self] in self?.start()}}
    func rebuild() {
        menu.removeAllItems()
        @discardableResult func add(_ s:String,_ a:Selector?=nil,_ to:NSMenu?=nil,_ on:Bool=false,_ tag:Int=0)->NSMenuItem {
            let m=NSMenuItem(title:s,action:a,keyEquivalent:"");m.target=self;m.tag=tag;m.state=on ? .on:.off;(to ?? menu).addItem(m);return m
        }
        add("Marmo 鼠标小队 · "+(failed ? "绘制失败，已恢复系统指针":paused ? "已暂停":fallback ? "已保留系统指针":marmot.names[marmot.coat]))
        add((paused ? "继续陪伴":"暂停并恢复系统指针")+(shortcut?.ref != nil ? "    ⌃⌥⌘M":""),#selector(togglePause))
        add("替换系统指针",#selector(toggleReplace),nil,replace);menu.addItem(.separator())
        let c=NSMenu(),s=NSMenu(),m=NSMenu()
        add("换伙伴和配色").submenu=c;for (i,n) in marmot.names.enumerated() {add(n,#selector(pickCoat(_:)),c,marmot.coat==i,i)}
        add("大小").submenu=s;for (i,n) in sizes.enumerated() {add(n.0,#selector(pickSize(_:)),s,size==i,i)}
        add("做个动作").submenu=m;for (i,n) in moves.enumerated() {add(n.1,#selector(demo(_:)),m,false,i)}
        add("打字时，它也敲键盘",#selector(toggleKeys),nil,keys)
        add("用麦克风时，它也说话",#selector(toggleMic),nil,mic)
        add("叫声",#selector(toggleSound),nil,sound);add("闲下来会睡着",#selector(toggleNaps),nil,naps);menu.addItem(.separator())
        add("打开试玩页",#selector(playroom));add("退出 Marmo 鼠标小队",#selector(quit))
    }
    @objc func togglePause() {paused.toggle();stop();start();rebuild()}
    @objc func toggleReplace() {replace.toggle();if !testing {prefs.set(replace,forKey:"replace")};stop();start()}
    @objc func pickCoat(_ i:NSMenuItem) {marmot.coat=i.tag;prefs.set(i.tag,forKey:"companion");action="wave"}
    @objc func pickSize(_ i:NSMenuItem) {size=i.tag;prefs.set(size,forKey:"size");action="hop"}
    @objc func demo(_ i:NSMenuItem) {paused=false;action=moves[i.tag].0}
    @objc func toggleSound() {sound.toggle();prefs.set(sound,forKey:"sound");if sound {action="scream"}}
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
        check("system arrow visible before start",cursor.arrowVisible);check("hot key registered",shortcut?.ref != nil);check("mouse monitor",monitor != nil)
        let a=Activity();a.update(2,1);a.update(3,2);let lone=a.typing;a.update(4,2.2);let burst=a.typing;a.update(4,3.2);let rest=a.typing;a.update(7,4);a.sample(4.01,keys:false,mic:false)
        check("typing: one key no, two keys yes, rests, switch turns it off",!lone && burst && !rest && !a.typing)
        check("sounds loaded",voices.count==2);check("windows let clicks through",panel.ignoresMouseEvents && dot.ignoresMouseEvents)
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
        let steps:[()->Void]=[
            {[self] in check("marmot and marker on screen",panel.isVisible && dot.isVisible && marmot.submitted>0);check("arrow hidden from background",cursor.held && !cursor.arrowVisible && !NSApp.isActive)
                check("marker on the real pointer",abs(dot.frame.midX-point.x)<=1 && abs(dot.frame.midY-point.y)<=1);togglePause()},
            {[self] in check("pause restores arrow",cursor.arrowVisible && !panel.isVisible && !dot.isVisible);togglePause()},
            {[self] in check("resume hides arrow",cursor.held && !cursor.arrowVisible);toggleReplace()},
            {[self] in check("companion mode keeps arrow",cursor.arrowVisible && !dot.isVisible && panel.isVisible);toggleReplace()},
            {[self] in check("replace again",cursor.held && !cursor.arrowVisible);menuWillOpen(menu)},
            {[self] in check("menu shows arrow",cursor.arrowVisible && !dot.isVisible);menuDidClose(menu)},
            {[self] in check("menu closed hides arrow",cursor.held && !cursor.arrowVisible);suspend("system");suspend("screen")},
            {[self] in check("system sleep restores arrow",cursor.arrowVisible && !cursor.held);wake("screen");check("stays away until every reason ends",cursor.arrowVisible && link==nil);wake("system")},
            {[self] in check("wake hides arrow",cursor.held && !cursor.arrowVisible);pace=[];action="dance"},{},{},{},{},{},{},{},
            {[self] in let v=pace.dropFirst(3).sorted(),hz=Double(panel.screen?.maximumFramesPerSecond ?? 60) // two seconds of dancing at full rate
                let mid=v[v.count/2]*1000,late=v[v.count*99/100]*1000;print("      display",hz,"Hz, frames",v.count,String(format:"median %.1f ms, p99 %.1f ms",mid,late))
                check("smooth on the real desktop",mid<1100/min(hz,120)+0.5 && late<34);stop()},
            {[self] in check("quit restores arrow",cursor.arrowVisible && !cursor.held);print("FAILURES",bad);fflush(stdout);exit(bad>0 ? 2:0)}]
        for (i,s) in steps.enumerated() {DispatchQueue.main.asyncAfter(deadline:.now()+Double(i+1)*0.3){s()}}
    }
}
let app=NSApplication.shared
if CommandLine.arguments.contains("--render") {var bad=0;App().renderAll{print($1 ? "PASS":"FAIL",$0);if !$1 {bad+=1}};exit(bad>0 ? 2:0)} // GPU only, never touches the cursor
app.setActivationPolicy(.accessory)
if let id=Bundle.main.bundleIdentifier,NSRunningApplication.runningApplications(withBundleIdentifier:id).contains(where:{$0.processIdentifier != getpid()}) {print("Marmo is already running.");exit(1)}
let delegate=App()
app.delegate=delegate
app.run()
