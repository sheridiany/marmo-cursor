import CoreAudio
import CoreGraphics
import Foundation

// Is somebody typing, is a microphone on? Reads a key counter and device flags only: never which key, never any sound.
final class Activity {
    private(set) var typing=false, talking=false
    private(set) var strike=false
    private var count:UInt32?, lastKey = -Double.infinity, until=0.0, poll=0.0, micPoll=0.0, asking=false

    func sample(_ t:Double,keys:Bool,mic:Bool) {
        strike=false
        if !keys {typing=false;count=nil;until=0}
        else if t>=poll {poll=t+0.075;update(CGEventSource.counterForEventType(.combinedSessionState,eventType:.keyDown),t)}
        if !mic {talking=false}
        else if t>=micPoll,!asking {
            micPoll=t+0.5;asking=true
            DispatchQueue.global(qos:.utility).async { // Core Audio can take a few frames to answer
                let on=Activity.microphoneOn()
                DispatchQueue.main.async {self.asking=false;self.talking=on}
            }
        }
    }
    // One lone key is a shortcut; two in quick succession are typing.
    func update(_ n:UInt32,_ t:Double) {
        strike=false
        if let old=count,n != old {
            strike=true
            if n &- old>1 || t-lastKey<0.55 {until=t+0.85}
            lastKey=t
        }
        count=n;typing=t<until
    }

    static func microphoneOn()->Bool {
        let system=AudioObjectID(kAudioObjectSystemObject)
        for d in list(system,kAudioHardwarePropertyDevices) where flag(d,kAudioDevicePropertyDeviceIsRunningSomewhere)==1 {
            // Virtual and aggregate devices are how apps record the computer's own sound.
            if [kAudioDeviceTransportTypeVirtual,kAudioDeviceTransportTypeAggregate].contains(flag(d,kAudioDevicePropertyTransportType)) {continue}
            if list(d,kAudioDevicePropertyStreams,kAudioObjectPropertyScopeInput).isEmpty {continue}
            if list(d,kAudioDevicePropertyStreams,kAudioObjectPropertyScopeOutput).isEmpty {return true}
            // A headset that is one device for both ways also runs while it only plays.
            if list(system,kAudioHardwarePropertyProcessObjectList).contains(where:{flag($0,kAudioProcessPropertyIsRunningInput)==1}) {return true}
        }
        return false
    }
    private static func flag(_ o:AudioObjectID,_ s:AudioObjectPropertySelector)->UInt32 {
        var a=AudioObjectPropertyAddress(mSelector:s,mScope:kAudioObjectPropertyScopeGlobal,mElement:kAudioObjectPropertyElementMain),v:UInt32=0,n:UInt32=4
        return AudioObjectGetPropertyData(o,&a,0,nil,&n,&v)==noErr ? v:0
    }
    private static func list(_ o:AudioObjectID,_ s:AudioObjectPropertySelector,_ scope:AudioObjectPropertyScope=kAudioObjectPropertyScopeGlobal)->[AudioObjectID] {
        var a=AudioObjectPropertyAddress(mSelector:s,mScope:scope,mElement:kAudioObjectPropertyElementMain),n:UInt32=0
        guard AudioObjectGetPropertyDataSize(o,&a,0,nil,&n)==noErr,n>0 else {return []}
        var r=[AudioObjectID](repeating:0,count:Int(n)/4)
        return AudioObjectGetPropertyData(o,&a,0,nil,&n,&r)==noErr ? Array(r.prefix(Int(n)/4)):[]
    }
}
