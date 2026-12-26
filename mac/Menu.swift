import AppKit

// Crop the same 16 rendered portraits as the web picker. Keep an alpha edge
// around each head so hats, tall ears and whiskers remain legible at 19 pt.
struct Portraits {
    private let faces:[CGImage]
    init() {
        guard let url=Bundle.main.url(forResource:"coats",withExtension:"webp"),
              let image=NSImage(contentsOf:url)?.cgImage(forProposedRect:nil,context:nil,hints:nil) else {faces=[];return}
        let tile=image.width/4
        faces=(0..<16).compactMap { i in
            let size=i>=8 ? 106:94
            let x=i%4*tile+(tile-size)/2,y=i/4*tile+(i<4 ? 17:i<8 ? 14:13)
            return image.cropping(to:CGRect(x:x,y:y,width:size,height:size))
        }
    }
    func icon(_ i:Int,_ pt:CGFloat=22)->NSImage? {
        guard faces.count==16,faces.indices.contains(i) else {return nil}
        let image=NSImage(cgImage:faces[i],size:NSSize(width:pt,height:pt))
        // A curved lower edge keeps the tiny bust from ending in a hard crop.
        return NSImage(size:image.size,flipped:false){ rect in
            let mask=NSBezierPath()
            mask.move(to:NSPoint(x:0,y:pt))
            mask.line(to:NSPoint(x:0,y:pt*0.44))
            mask.curve(to:NSPoint(x:pt,y:pt*0.44),controlPoint1:NSPoint(x:pt*0.04,y:-pt*0.14),controlPoint2:NSPoint(x:pt*0.96,y:-pt*0.14))
            mask.line(to:NSPoint(x:pt,y:pt));mask.close();mask.addClip()
            image.draw(in:rect)
            return true
        }
    }
}

extension App {
    var modeName:String {failed ? "绘制异常，系统指针已恢复":paused ? "已暂停":fallback || !replace ? "跟随指针":"替换指针"}
    var levelName:String {["静音","轻声","适中","响亮"][sound ? soundLevel:0]}
    func symbol(_ name:String)->NSImage? {
        NSImage(systemSymbolName:name,accessibilityDescription:nil)?.withSymbolConfiguration(
            .init(pointSize:14,weight:.medium))
    }
    func refreshBadge() {
        guard let button=item?.button else {return}
        let name=marmot.names[marmot.coat]
        let face=portraits.icon(marmot.coat,19) ?? symbol("pawprint.fill")
        button.image=failed ? symbol("exclamationmark.circle.fill"):paused ? symbol("pause.circle.fill"):face
        button.imageScaling = .scaleProportionallyDown
        button.toolTip="Marmo · "+name+" · "+modeName
        button.setAccessibilityLabel("Marmo 鼠标小队，"+name+"，"+modeName)
    }
    private func identity()->NSMenuItem {
        let row=NSMenuItem()
        let root=NSView(frame:NSRect(x:0,y:0,width:258,height:60))
        let face=NSImageView(frame:NSRect(x:15,y:9,width:42,height:42))
        face.image=portraits.icon(marmot.coat,42)
        root.addSubview(face)
        for (n,title) in [marmot.names[marmot.coat],modeName+"  ·  "+sizes[size].0+"  ·  "+levelName].enumerated() {
            let label=NSTextField(labelWithString:title)
            label.frame=NSRect(x:67,y:n==0 ? 30:11,width:186,height:19)
            label.font = .systemFont(ofSize:n==0 ? 14:12,weight:n==0 ? .semibold:.regular)
            label.textColor = n==0 ? .labelColor:.secondaryLabelColor
            label.lineBreakMode = .byTruncatingTail
            root.addSubview(label)
        }
        row.view=root;row.title="Marmo · "+marmot.names[marmot.coat]
        return row
    }
    func rebuild() {
        refreshBadge()
        menu.removeAllItems()
        @discardableResult func add(_ text:String,_ icon:String,_ action:Selector?=nil,_ parent:NSMenu?=nil,_ selected:Bool=false,_ tag:Int=0)->NSMenuItem {
            let row=NSMenuItem(title:text,action:action,keyEquivalent:"")
            row.target=self;row.tag=tag;row.state=selected ? .on:.off
            if !icon.isEmpty {row.image=symbol(icon)}
            (parent ?? menu).addItem(row)
            return row
        }
        func group(_ title:String,_ icon:String)->NSMenu {
            let child=NSMenu(title:title)
            add(title,icon).submenu=child
            return child
        }
        menu.addItem(identity())
        let pause=add(failed ? "重新启动伙伴":paused ? "继续陪伴":"暂停陪伴",paused || failed ? "play.fill":"pause.fill",#selector(togglePause))
        if shortcut?.ref != nil {pause.keyEquivalent="m";pause.keyEquivalentModifierMask=[.control,.option,.command]}
        pause.toolTip="暂停时恢复系统指针，保留当前伙伴和设置"
        add("替换系统指针","cursorarrow",#selector(toggleReplace),nil,replace).toolTip="关闭后保留系统指针，伙伴仍会跟随"
        menu.addItem(.separator())
        let coats=group("伙伴与配色","pawprint.fill")
        for (k,title) in [(2,"土拨鼠"),(0,"企鹅"),(1,"柯基")] {
            if k != 2 {coats.addItem(.separator())}
            coats.addItem(.sectionHeader(title:title))
            for (i,name) in marmot.names.enumerated() where marmot.species[i]==k {
                let row=add(name,"",#selector(pickCoat(_:)),coats,i==marmot.coat,i)
                row.image=portraits.icon(i)
            }
        }
        let sizesMenu=group("伙伴大小","arrow.up.left.and.arrow.down.right")
        for (i,n) in sizes.enumerated(){
            add(n.0+"  ·  "+String(Int(n.1))+" pt","",#selector(pickSize(_:)),sizesMenu,size==i,i).image=portraits.icon(marmot.coat,CGFloat(13+i*3))
        }
        let actions=group("做个动作","sparkles")
        let symbols=["hand.tap","bolt.fill","circle.dotted","hare","fork.knife","heart.fill","keyboard","bubble.left","music.note","hand.wave","binoculars","pawprint","tornado","moon.zzz","wind","moon","exclamationmark.bubble"]
        for (i,n) in moves.enumerated(){
            if [6,10].contains(i){actions.addItem(.separator())}
            add(n.1,symbols[i],#selector(demo(_:)),actions,false,i)
        }
        let volume=group("叫声与音量",sound ? "speaker.wave.2":"speaker.slash")
        for (i,n) in ["静音","轻声","适中","响亮"].enumerated(){
            add(n,["speaker.slash","speaker.wave.1","speaker.wave.2","speaker.wave.3"][i],#selector(level(_:)),volume,n==levelName,i)
        }
        volume.addItem(.separator())
        volume.addItem(.sectionHeader(title:"试听 · "+marmot.names[marmot.coat]))
        let signature=["滑行鸣叫","兴奋连吠","长鸣"][marmot.species[marmot.coat]]
        for (i,n) in ["招手", "撒娇", signature, "探头"].enumerated(){
            add(n,"play.circle",#selector(previewVoice(_:)),volume,false,i).toolTip="仅试听一次，不改变音量设置"
        }
        menu.addItem(.separator())
        add("打字时跟着敲","keyboard",#selector(toggleKeys),nil,keys).toolTip="只看按键次数，不读取输入内容"
        add("开麦时跟着说","mic",#selector(toggleMic),nil,mic).toolTip="开麦时模拟说话和倾听，不录音、不出声"
        add("空闲时打盹","moon.zzz",#selector(toggleNaps),nil,naps).toolTip="移动鼠标即可唤醒"
        menu.addItem(.separator())
        add("打开试玩场","gamecontroller",#selector(playroom))
        add("退出 Marmo","power",#selector(quit))
    }
    @objc func level(_ row:NSMenuItem) {
        sound=row.tag>0
        if sound {soundLevel=row.tag}
        if !testing {prefs.set(sound,forKey:"sound");prefs.set(soundLevel,forKey:"voiceLevel")}
        if sound {playVoice(voiceKey(0))}
        else {voices.values.forEach{$0.stop()}}
    }
    func voiceKey(_ index:Int)->String {
        ["penguin","corgi","marmot"][marmot.species[marmot.coat]]+"-"+["wave","cute","call","dig"][index]
    }
    @objc func previewVoice(_ row:NSMenuItem){playVoice(voiceKey(row.tag))}
    func playVoice(_ key:String) {
        guard let clip=voices[key] else {return}
        voices.values.forEach{if $0.isPlaying {$0.stop()}}
        clip.volume=sound ? [Float(0),0.32,0.63,1][soundLevel]:0.32
        clip.play()
    }
}
