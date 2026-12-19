var started=new Date().getTime();
var fs=new ActiveXObject("Scripting.FileSystemObject"),args=WScript.Arguments;
if(args.length && args(0)==="--validate"){
 var dirs=new Enumerator(fs.GetFolder(args(1)).SubFolders),count=0;
 for(;!dirs.atEnd();dirs.moveNext()){
 var folder=dirs.item();
 if(!/^([123][LR]|[LR][123]|4)/i.test(folder.Name))continue;
 count++;
 var layers=["0","1","2","3","4","4-1"];
 for(var i=0;i<layers.length;i++){
 var path=fs.BuildPath(folder.Path,layers[i]+".png");
 if(!fs.FileExists(path)){WScript.Echo(path);WScript.Quit(1)}
 }}
 WScript.Echo(count);WScript.Quit(count?0:1);
}
var target=fs.BuildPath(fs.GetSpecialFolder(2),fs.GetTempName()+".html");
var html=fs.CreateTextFile(target,false,true);
html.Write(/*HTML*/);
html.Close();
if(args.length&&args(0)==="--test")WScript.Echo(target);
else new ActiveXObject("Shell.Application").ShellExecute(target);
if(args.length&&args(0)==="--profile")WScript.Echo("launcher ms: "+(new Date().getTime()-started));
