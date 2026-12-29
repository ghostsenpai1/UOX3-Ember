function CommandRegistration()
{
	RegisterCommand("champtitles",0,true);
}
function command_CHAMPTITLES(socket,args)
{
	if(socket && ValidateObject(socket.currentChar)) TriggerEvent(7508,"OpenChampionTitles",socket.currentChar);
}
