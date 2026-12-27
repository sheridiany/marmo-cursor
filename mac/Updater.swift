import AppKit
import CryptoKit
import Security

// Quiet self-update. The feed is signed with a key that stays in the maintainer's keychain, so a changed server,
// CDN or network can at worst withhold an update, never deliver a different program.
struct Release:Codable {let version:String, build:Int, system:String, url:URL, size:Int, sha256:String, notes:String}

struct Refusal:LocalizedError {
    let errorDescription:String?
    init(_ why:String) {errorDescription=why}
}

enum Update {
    static let feed=URL(string:"https://marmo.oofy.si/update.json")!
    static let key="q7v7wiFU2jMPuM+6gjMLsaO9RpK3Hft2YEnZsyDc37g="
    static let id="studio.marmo.cursor"

    private struct Envelope:Decodable {let payload,signature:Data}
    static func read(_ data:Data,_ key:String)throws->Release {
        let box=try JSONDecoder().decode(Envelope.self,from:data)
        guard let raw=Data(base64Encoded:key),let lock=try? Curve25519.Signing.PublicKey(rawRepresentation:raw),lock.isValidSignature(box.signature,for:box.payload) else {throw Refusal("更新清单的签名不对，已忽略。")}
        return try JSONDecoder().decode(Release.self,from:box.payload)
    }
    static func info(_ app:URL)->(id:String,build:Int) {
        let d=NSDictionary(contentsOf:app.appendingPathComponent("Contents/Info.plist"))
        return (d?["CFBundleIdentifier"] as? String ?? "",Int(d?["CFBundleVersion"] as? String ?? "") ?? 0)
    }
    // Why this copy cannot replace itself, or nil.
    static func obstacle(_ app:URL)->String? {
        if app.path.contains("/AppTranslocation/") {return "请先把 Marmo 拖进“应用程序”文件夹，再打开一次，之后就能自动更新。"}
        let files=FileManager.default,folder=app.deletingLastPathComponent().path
        return files.isWritableFile(atPath:folder) && files.isWritableFile(atPath:app.path) ? nil:"没有权限替换 \(app.path)，请用管理员账户更新。"
    }
    // The newest release if it is newer than `build` and runs on this Mac.
    static func look(_ feed:URL,_ key:String,newerThan build:Int)async throws->Release? {
        var ask=URLRequest(url:feed,cachePolicy:.reloadIgnoringLocalAndRemoteCacheData,timeoutInterval:20)
        if !feed.isFileURL {ask.url=URL(string:feed.absoluteString+"?t=\(Int(Date().timeIntervalSince1970/300))")} // past a CDN copy
        let (data,answer)=try await session.data(for:ask)
        if let web=answer as? HTTPURLResponse,web.statusCode != 200 {throw Refusal("更新服务器暂时没有回应（\(web.statusCode)）。")}
        guard data.count<65536 else {throw Refusal("更新清单不正常，已忽略。")}
        let r=try read(data,key)
        guard r.url.scheme=="https" || feed.isFileURL && r.url.isFileURL else {throw Refusal("下载地址不安全，已忽略。")}
        let need=r.system.split(separator:".").compactMap{Int($0)}+[0,0]
        guard ProcessInfo.processInfo.isOperatingSystemAtLeast(.init(majorVersion:need[0],minorVersion:need[1],patchVersion:0)) else {return nil}
        return r.build>build ? r:nil
    }
    // Downloads, checks everything there is to check, and leaves a ready app in `folder`.
    static func fetch(_ r:Release,into folder:URL)async throws->URL {
        let files=FileManager.default
        try? files.removeItem(at:folder);try files.createDirectory(at:folder,withIntermediateDirectories:true)
        let (got,answer)=try await session.download(for:URLRequest(url:r.url,timeoutInterval:60))
        defer {try? files.removeItem(at:got)}
        if let web=answer as? HTTPURLResponse,web.statusCode != 200 {throw Refusal("新版下载失败（\(web.statusCode)）。")}
        let zip=try Data(contentsOf:got,options:.mappedIfSafe)
        guard zip.count==r.size,SHA256.hash(data:zip).map({String(format:"%02x",$0)}).joined()==r.sha256 else {throw Refusal("新版没有下载完整，稍后会再试。")}
        guard run("/usr/bin/ditto",["-x","-k",got.path,folder.path])==0 else {throw Refusal("新版解压失败。")}
        let app=folder.appendingPathComponent("Marmo.app"),found=info(app)
        guard found.id==id,found.build==r.build,sound(app) else {throw Refusal("新版文件不完整，没有安装。")}
        return app
    }
    static func sound(_ app:URL)->Bool {
        var code:SecStaticCode?
        guard SecStaticCodeCreateWithPath(app as CFURL,[],&code)==errSecSuccess,let code else {return false}
        return SecStaticCodeCheckValidity(code,SecCSFlags(rawValue:kSecCSStrictValidate|kSecCSCheckAllArchitectures|kSecCSCheckNestedCode),nil)==errSecSuccess
    }
    // A program cannot replace itself while it runs. This waits for it to leave, swaps, opens the new one, and puts
    // the old one back if the new one has not reported in after 20 seconds.
    static func swap(_ new:URL,_ app:URL,_ build:Int,after pid:Int32,path:String?="/usr/bin:/bin:/usr/sbin:/sbin")throws->Process {
        let script="""
        pid=$1 new=$2 app=$3 build=$4 id=\(id) keep="$(dirname "$2")/previous.app" next="$3.new" n=0
        while kill -0 "$pid" 2>/dev/null; do n=$((n+1)); [ $n -gt 150 ] && exit 1; sleep .1; done
        rm -rf "$keep" "$next"
        if ! { ditto "$new" "$next" && mv "$app" "$keep" && mv "$next" "$app"; }; then
          rm -rf "$next"; [ -e "$app" ] || mv "$keep" "$app"; defaults write $id badBuild -int "$build"; open "$app"; exit 1
        fi
        open "$app"; n=0
        while [ $n -lt 40 ]; do
          [ "$(defaults read $id goodBuild 2>/dev/null)" = "$build" ] && { rm -rf "$keep" "$new"; exit 0; }
          n=$((n+1)); sleep .5
          [ $n = 12 ] && ! pgrep -f "^$app/Contents/MacOS/Marmo" >/dev/null && open "$app"
        done
        pkill -f "^$app/Contents/MacOS/Marmo"; sleep .5
        rm -rf "$app"; mv "$keep" "$app"; defaults write $id badBuild -int "$build"; open "$app"; exit 2
        """
        let p=Process();p.executableURL=URL(fileURLWithPath:"/bin/sh");p.arguments=["-c",script,"marmo-update",String(pid),new.path,app.path,String(build)]
        if let path {p.environment=ProcessInfo.processInfo.environment.merging(["PATH":path]){$1}}
        p.standardInput=FileHandle.nullDevice;p.standardOutput=FileHandle.nullDevice;p.standardError=FileHandle.nullDevice
        try p.run();return p
    }
    private static func run(_ tool:String,_ args:[String])->Int32 {
        let p=Process();p.executableURL=URL(fileURLWithPath:tool);p.arguments=args;p.standardError=FileHandle.nullDevice
        do {try p.run()} catch {return -1}
        p.waitUntilExit();return p.terminationStatus
    }
    private static let session:URLSession={
        let c=URLSessionConfiguration.ephemeral;c.waitsForConnectivity=false;c.timeoutIntervalForResource=600
        c.httpAdditionalHeaders=["User-Agent":"Marmo/"+(Bundle.main.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String ?? "0")]
        return URLSession(configuration:c)
    }()

    // Marmo --update <feed> <app>: the same steps without a window, for tests/update.sh.
    static func command(_ args:[String])->Never {
        let app=URL(fileURLWithPath:args[1]),key=ProcessInfo.processInfo.environment["MARMO_UPDATE_KEY"] ?? key
        Task.detached {
            do {
                if let why=obstacle(app) {throw Refusal(why)}
                guard let r=try await look(URL(string:args[0])!,key,newerThan:info(app).build) else {print("current");exit(0)}
                let folder=FileManager.default.temporaryDirectory.appendingPathComponent("marmo-update-\(getpid())")
                let new=try await fetch(r,into:folder),helper=try swap(new,app,r.build,after:99999999,path:nil)
                helper.waitUntilExit();try? FileManager.default.removeItem(at:folder)
                print(helper.terminationStatus==0 ? "updated \(r.version)":"kept the old version");exit(helper.terminationStatus)
            } catch {print("refused:",error.localizedDescription);exit(3)}
        }
        dispatchMain()
    }
}

// Decides when: looks 30 s after launch and then every six hours, installs once you have been away for three minutes.
final class Updater {
    enum State {case idle,busy,current,ready(Release,URL),failed(String)}
    private(set) var state=State.idle
    private let prefs:UserDefaults, leave:()->Void
    private var clock:NSBackgroundActivityScheduler?, waiting:Timer?
    let build=Int(Bundle.main.object(forInfoDictionaryKey:"CFBundleVersion") as? String ?? "") ?? 0
    let version=Bundle.main.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String ?? "?"
    private let patience=Double(ProcessInfo.processInfo.environment["MARMO_UPDATE_IDLE"] ?? "") ?? 180
    var automatic:Bool {didSet {prefs.set(automatic,forKey:"autoUpdate");automatic ? begin():pause()}}
    private var folder:URL {FileManager.default.urls(for:.cachesDirectory,in:.userDomainMask)[0].appendingPathComponent(Update.id+"/update")}

    init(_ prefs:UserDefaults,leave:@escaping ()->Void) {
        self.prefs=prefs;self.leave=leave
        prefs.register(defaults:["autoUpdate":true]);automatic=prefs.bool(forKey:"autoUpdate")
    }
    func start() {
        // Tells the helper that this build runs. Without it the previous one comes back.
        DispatchQueue.main.asyncAfter(deadline:.now()+2) {[self] in prefs.set(build,forKey:"goodBuild")}
        if automatic {begin()}
    }
    private func begin() {
        DispatchQueue.main.asyncAfter(deadline:.now()+min(30,patience)) {[weak self] in guard let self,self.automatic else {return};Task{@MainActor in await self.check()}}
        clock?.invalidate() // an invalidated scheduler never runs again, so every start gets its own
        let c=NSBackgroundActivityScheduler(identifier:Update.id+".update");clock=c
        c.repeats=true;c.interval=6*3600;c.tolerance=3600;c.qualityOfService = .utility
        c.schedule {[weak self] done in Task{@MainActor in await self?.check();done(.finished)}}
        if case .ready=state {watch()}
    }
    private func pause() {clock?.invalidate();clock=nil;waiting?.invalidate();waiting=nil}
    @MainActor func check(asked:Bool=false)async {
        switch state {case .busy,.ready:return;default:break}
        state = .busy
        do {
            guard let r=try await Update.look(Update.feed,Update.key,newerThan:build),asked || r.build != prefs.integer(forKey:"badBuild") else {state = .current;return}
            if let why=Update.obstacle(Bundle.main.bundleURL) {throw Refusal(why)}
            state = .ready(r,try await Update.fetch(r,into:folder))
            if automatic {watch()}
        } catch {state = .failed(error is Refusal ? error.localizedDescription:"连不上更新服务器，请检查网络后再试。")}
    }
    private func watch() {
        waiting?.invalidate()
        let t=Timer(timeInterval:min(60,patience),repeats:true) {[weak self] _ in
            guard let self,CGEventSource.secondsSinceLastEventType(.combinedSessionState,eventType:CGEventType(rawValue:~0)!)>=self.patience else {return}
            self.install()
        }
        t.tolerance=min(15,patience/4);RunLoop.main.add(t,forMode:.common);waiting=t
    }
    func install() {
        guard case let .ready(r,app)=state else {return}
        waiting?.invalidate();waiting=nil
        // The system may have emptied the caches folder since.
        guard Update.info(app).build==r.build,Update.sound(app) else {state = .idle;Task{@MainActor in await check()};return}
        do {_=try Update.swap(app,Bundle.main.bundleURL,r.build,after:getpid());leave()} catch {state = .failed("没能开始更新：\(error.localizedDescription)")}
    }
}
