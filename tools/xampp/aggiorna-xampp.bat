@echo off
rem Copia la versione attuale del repo in XAMPP (http://localhost/villaclass/).
rem api\config.php locale e la cartella _locale restano.
set SRC=%~dp0..\..\public
set DST=C:\xampp\htdocs\villaclass
robocopy "%SRC%" "%DST%" /E /XF config.php /NFL /NDL /NJH /NJS
robocopy "%~dp0" "%DST%\_locale" installa.php mock-ai.php .htaccess /NFL /NDL /NJH /NJS
copy /Y "%~dp0..\..\sql\schema.sql" "%DST%\_locale\schema.sql" >nul
echo Fatto: http://localhost/villaclass/
pause
