Steps of running project:

1. run in termihal in order to set your admin password:
 
 $password = Read-Host "set master admin pass" -AsSecureString
>> $plain = [System.Net.NetworkCredential]::new("", $password).Password
>> $sha = [System.Security.Cryptography.SHA256]::Create()
>> $bytes = [System.Text.Encoding]::UTF8.GetBytes($plain.Trim())
>> $hash = [BitConverter]::ToString($sha.ComputeHash($bytes)).Replace("-","").ToLower()
>> Write-Output $hash
>> Remove-Variable plain,password,bytes
>> $sha.Dispose()

paste the output in master.ts file 

2. npm install

3. connect to mongo:
$env:SEAL_AUTO_START_MONGO="1"


4. build :
npm.cmd run build   

5. start: 
npm.cmd start     


you need:

node.js 24+
mongodb community server