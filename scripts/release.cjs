// node scripts/release.cjs [out.json] -> the signed update feed for dist/Marmo-Mac.zip.
// The private key lives in the login keychain only (service "marmo-update-key"). Every installed copy trusts exactly the
// public key in mac/Updater.swift, so losing the private one means people have to reinstall by hand once.
//   node scripts/release.cjs --new-key   makes a key pair; refuses if there already is one
const fs=require('fs'),crypto=require('crypto'),{execFileSync,spawnSync}=require('child_process'),path=require('path'),root=path.join(__dirname,'..')
const service='marmo-update-key',swift=path.join(root,'mac/Updater.swift')
const stored=()=>{const r=spawnSync('security',['find-generic-password','-s',service,'-w'],{encoding:'utf8'});return r.status===0?r.stdout.trim():''}
const open=der=>crypto.createPrivateKey({key:Buffer.from(der,'base64'),format:'der',type:'pkcs8'})
const publicKey=k=>crypto.createPublicKey(k).export({format:'der',type:'spki'}).subarray(-32).toString('base64')
if(process.argv[2]==='--new-key'){
  if(stored()){console.error('There already is a key. Replacing it would cut off every installed copy.');process.exit(1)}
  const der=crypto.generateKeyPairSync('ed25519').privateKey.export({format:'der',type:'pkcs8'}).toString('base64')
  // through stdin, so the key never shows up in a process list
  const r=spawnSync('security',['-i'],{input:`add-generic-password -a marmo -s ${service} -l "Marmo update signing key" -w ${der}\n`,encoding:'utf8'})
  if(r.status!==0||stored()!==der){console.error('Could not store the key: '+r.stderr);process.exit(1)}
  fs.writeFileSync(swift,fs.readFileSync(swift,'utf8').replace(/static let key="[^"]*"/,`static let key="${publicKey(open(der))}"`))
  console.log('New key stored in the keychain, public half written to mac/Updater.swift');process.exit()
}
const secret=process.env.MARMO_SIGNING_KEY||stored();if(!secret){console.error('No signing key in the keychain');process.exit(1)}
const key=open(secret),plist=k=>execFileSync('plutil',['-extract',k,'raw',path.join(root,'dist/Marmo.app/Contents/Info.plist')],{encoding:'utf8'}).trim()
if(!process.env.MARMO_SIGNING_KEY&&!fs.readFileSync(swift,'utf8').includes(`"${publicKey(key)}"`)){console.error('This key does not match the one in mac/Updater.swift');process.exit(1)}
const zip=fs.readFileSync(process.env.MARMO_ZIP||path.join(root,'dist/Marmo-Mac.zip')),sha256=crypto.createHash('sha256').update(zip).digest('hex')
const release={version:plist('CFBundleShortVersionString'),build:+plist('CFBundleVersion'),system:plist('LSMinimumSystemVersion'),
  url:process.env.MARMO_ZIP_URL||'https://marmo.oofy.si/Marmo-Mac.zip?v='+sha256.slice(0,12),size:zip.length,sha256,notes:fs.readFileSync(path.join(root,'mac/NOTES'),'utf8').trim(),...JSON.parse(process.env.MARMO_RELEASE||'{}')}
const payload=Buffer.from(JSON.stringify(release)),signature=crypto.sign(null,payload,key)
if(!crypto.verify(null,payload,crypto.createPublicKey(key),signature))throw Error('signature does not verify')
fs.writeFileSync(process.argv[2]||path.join(root,'site/update.json'),JSON.stringify({payload:payload.toString('base64'),signature:signature.toString('base64'),readable:release})+'\n')
console.log('signed',release.version,'build',release.build,sha256.slice(0,12))
