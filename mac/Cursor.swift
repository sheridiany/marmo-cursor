import AppKit
import Carbon.HIToolbox

// CGDisplayHideCursor usually only applies to the foreground application.
// Scope the additional property to our own WindowServer connection. If the
// optional symbols or the visibility check fail, keep the native cursor.
final class CursorLease {
    typealias Connection = @convention(c) () -> Int32
    typealias Property = @convention(c) (Int32, Int32, CFString, CFBoolean) -> Int32
    typealias Visibility = @convention(c) () -> UInt32
    private let visible: Visibility?
    private let connection: Int32?
    private let property: Property?
    private(set) var held=false
    var arrowVisible: Bool { (visible?() ?? 1) != 0 }
    init(){
        let p=dlopen(nil,RTLD_NOW)
        visible=dlsym(p,"CGCursorIsVisible").map {unsafeBitCast($0,to:Visibility.self)}
        property=dlsym(p,"CGSSetConnectionProperty").map {unsafeBitCast($0,to:Property.self)}
        connection=dlsym(p,"CGSMainConnectionID").map {unsafeBitCast($0,to:Connection.self)()}
    }
    @discardableResult func acquire() -> Bool {
        if held {return true}
        guard visible != nil, let id=connection, let set=property,
              set(id,id,"SetsCursorInBackground" as CFString,kCFBooleanTrue)==0 else {return false}
        held = CGDisplayHideCursor(CGMainDisplayID()) == .success
        if !held { _=set(id,id,"SetsCursorInBackground" as CFString,kCFBooleanFalse) }
        return held
    }
    func release(){
        guard held else {return}
        if CGDisplayShowCursor(CGMainDisplayID()) == .success {
            held=false
            if let id=connection { _=property?(id,id,"SetsCursorInBackground" as CFString,kCFBooleanFalse) }
        }
    }
    deinit {release()}
}

// A registered shortcut needs no keyboard event monitor.
final class Shortcut {
    var ref: EventHotKeyRef?
    var handler: EventHandlerRef?
    let action:()->Void
    init(_ callback:@escaping ()->Void) {
        action=callback
        var spec=EventTypeSpec(eventClass:OSType(kEventClassKeyboard),eventKind:UInt32(kEventHotKeyPressed))
        let result=InstallEventHandler(GetApplicationEventTarget(),{_,_,context in
            if let context { Unmanaged<Shortcut>.fromOpaque(context).takeUnretainedValue().action() }
            return noErr
        },1,&spec,Unmanaged.passUnretained(self).toOpaque(),&handler)
        if result == noErr {
            let token=EventHotKeyID(signature:0x4D61726D,id:1)
            RegisterEventHotKey(UInt32(kVK_ANSI_M), UInt32(cmdKey|optionKey|controlKey),token,GetApplicationEventTarget(),0,&ref)
        }
    }
    deinit {
        if let ref {UnregisterEventHotKey(ref)}
        if let handler {RemoveEventHandler(handler)}
    }
}
