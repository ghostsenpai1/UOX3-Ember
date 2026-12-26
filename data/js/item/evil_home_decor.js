// Ember gothic home decor redemption. Each token grants one unplaced deed.
var gothicDecorEnabled = true;
var gothicDecorMinimumEra = "ml";
var gothicDecorRewards = [
	["Twilight portrait", "ember_gothic_portrait", 0x0ea6, "Reactive", 1230],
	["Mourning portrait", "ember_gothic_portrait_mourning", 0x0ea7, "Shifting", 1305],
	["Restless portrait", "ember_gothic_portrait_restless", 0x0ea6, "Shifting", 1423],
	["Veiled portrait", "ember_gothic_portrait_veiled", 0x0ea7, "Shifting", 2215],
	["Thorn bed", "ember_gothic_bed", 0x0a63, "2 tiles", 0],
	["Gravewood couch", "ember_gothic_couch", 0x4c8d, "3 tiles", 0],
	["Crypt stone table", "ember_gothic_table", 0x1205, "3 tiles", 0],
	["Ember throne", "ember_gothic_throne", 0x0b32, "Reactive seat", 0],
	["Scrying mirror", "ember_gothic_mirror", 0x403a, "Reactive (SA+)", 0, "sa"],
	["Azure fairy statue", "ember_gothic_fairy_azure", 0x25b6, "Animated", 1305],
	["Jade fairy statue", "ember_gothic_fairy_jade", 0x25b6, "Animated", 1423],
	["Chartreuse fairy", "ember_gothic_fairy_lime", 0x25b6, "Animated", 1420],
	["Amber fairy statue", "ember_gothic_fairy_amber", 0x25b6, "Animated", 2216],
	["Ivory fairy statue", "ember_gothic_fairy_ivory", 0x25b6, "Animated", 1150],
	["Ashen ritual dais", "ember_gothic_dais", 0x1216, "3 x 3 offering altar", 0]
];
var gothicDecorPageSize = 8;

function GothicRewardAvailable( reward )
{
	return !reward[5] || EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( reward[5] );
}

function GothicDecorAvailable()
{
	return gothicDecorEnabled && EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( gothicDecorMinimumEra );
}

// Require the actual backpack (or a bag inside it), not bank/trade/equipment.
function GothicDecorInBackpack( player, item )
{
	if( !ValidateObject( player ) || !ValidateObject( item ) || !ValidateObject( player.pack ))
		return false;
	var parent = item.container;
	for( var depth = 0; depth < 32 && ValidateObject( parent ) && parent.isItem; depth++ )
	{
		if( parent.serial == player.pack.serial )
			return true;
		parent = parent.container;
	}
	return false;
}

function ClearGothicDecorSession( player )
{
	player.SetTempTag( "GothicDecorToken", null );
	player.SetTempTag( "GothicDecorNonce", null );
	player.SetTempTag( "GothicDecorChoice", null );
	player.SetTempTag( "GothicDecorPage", null );
}

function GothicDecorButtonBase( player )
{
	// A fresh namespace for each page prevents old selection/confirmation replies.
	var base = RandomNumber( 1, 1000000 ) * 100;
	player.SetTempTag( "GothicDecorNonce", base );
	return base;
}

function ShowGothicDecorCollection( player, page )
{
	page = Math.max( 0, Math.min( Math.ceil( gothicDecorRewards.length / gothicDecorPageSize ) - 1, Number( page ) || 0 ));
	var base = GothicDecorButtonBase( player );
	player.SetTempTag( "GothicDecorChoice", null );
	player.SetTempTag( "GothicDecorPage", page );
	var gump = new Gump();
	gump.AddPage( 0 );
	gump.AddBackground( 0, 0, 520, 460, 2600 );
	gump.AddText( 24, 18, 1152, "Ember Gothic Home Decor" );
	gump.AddText( 24, 43, 1152, "Choose one decoration to redeem as a house deed." );
	for( var i = page * gothicDecorPageSize; i < Math.min( gothicDecorRewards.length, ( page + 1 ) * gothicDecorPageSize ); i++ )
	{
		var reward = gothicDecorRewards[i];
		var slot = i % gothicDecorPageSize;
		var x = 24 + ( slot % 2 ) * 244;
		var y = 77 + Math.floor( slot / 2 ) * 84;
		if( GothicRewardAvailable( reward ))
			gump.AddButton( x, y + 7, 4005, 4007, 1, 0, base + i + 1 );
		if( reward[4] )
			gump.AddPictureColor( x + 34, y, reward[2], reward[4] );
		else
			gump.AddPicture( x + 34, y, reward[2] );
		gump.AddText( x + 99, y + 7, 1152, reward[0] );
		gump.AddText( x + 99, y + 30, 1152, reward[3] );
	}
	gump.AddButton( 24, 420, 4017, 4019, 1, 0, base + 92 );
	gump.AddText( 60, 420, 1152, "Close" );
	if( page > 0 )
	{
		gump.AddButton( 200, 420, 4014, 4016, 1, 0, base + 94 );
		gump.AddText( 234, 420, 1152, "Previous" );
	}
	if( ( page + 1 ) * gothicDecorPageSize < gothicDecorRewards.length )
	{
		gump.AddButton( 390, 420, 4005, 4007, 1, 0, base + 93 );
		gump.AddText( 424, 420, 1152, "Next" );
	}
	gump.Send( player.socket );
	gump.Free();
}

function ShowGothicDecorConfirmation( player, choice )
{
	var reward = gothicDecorRewards[choice];
	var base = GothicDecorButtonBase( player );
	player.SetTempTag( "GothicDecorChoice", choice + 1 );
	var gump = new Gump();
	gump.AddPage( 0 );
	gump.AddBackground( 0, 0, 390, 260, 2600 );
	gump.AddText( 24, 20, 1152, "Confirm your decoration" );
	if( reward[4] )
		gump.AddPictureColor( 30, 60, reward[2], reward[4] );
	else
		gump.AddPicture( 30, 60, reward[2] );
	gump.AddText( 110, 67, 1152, reward[0] );
	gump.AddText( 110, 90, 1152, reward[3] );
	gump.AddText( 24, 150, 1152, "Redeeming consumes your collection token." );
	gump.AddButton( 24, 204, 4005, 4007, 1, 0, base + 90 );
	gump.AddText( 60, 204, 1152, "Redeem" );
	gump.AddButton( 235, 204, 4014, 4016, 1, 0, base + 91 );
	gump.AddText( 270, 204, 1152, "Back" );
	gump.Send( player.socket );
	gump.Free();
}

function onUseChecked( player, token )
{
	if( !ValidateObject( player ) || !player.socket || player.dead || !ValidateObject( token ))
		return false;
	if( !GothicDecorAvailable() )
	{
		player.socket.SysMessage( "This collection is not available in the current shard era." );
		return false;
	}
	if( !GothicDecorInBackpack( player, token ))
	{
		player.socket.SysMessage( "The collection token must be in your backpack." );
		return false;
	}
	ClearGothicDecorSession( player );
	player.SetTempTag( "GothicDecorToken", token.serial );
	ShowGothicDecorCollection( player );
	return false;
}

function onGumpPress( socket, button )
{
	var player = socket.currentChar;
	if( !ValidateObject( player ))
		return;
	if( button == 0 )
	{
		ClearGothicDecorSession( player );
		return;
	}
	var base = Number( player.GetTempTag( "GothicDecorNonce" ));
	if( !base || button <= base || button >= base + 100 )
		return;
	var action = button - base;
	var choice = Number( player.GetTempTag( "GothicDecorChoice" ));
	var page = Number( player.GetTempTag( "GothicDecorPage" ) || 0 );
	var token = CalcItemFromSer( Number( player.GetTempTag( "GothicDecorToken" )));
	if( player.dead || !GothicDecorAvailable() || !GothicDecorInBackpack( player, token ) ||
		!token.GetTag( "EmberGothicCollectionToken" ))
	{
		ClearGothicDecorSession( player );
		socket.SysMessage( "The collection token is no longer available to redeem." );
		return;
	}
	if( action == 92 )
		ClearGothicDecorSession( player );
	else if( action == 91 && choice )
		ShowGothicDecorCollection( player, page );
	else if( !choice && ( action == 93 || action == 94 ))
		ShowGothicDecorCollection( player, page + ( action == 93 ? 1 : -1 ));
	else if( !choice && action > page * gothicDecorPageSize && action <= Math.min( gothicDecorRewards.length, ( page + 1 ) * gothicDecorPageSize ) && GothicRewardAvailable( gothicDecorRewards[action - 1] ))
		ShowGothicDecorConfirmation( player, action - 1 );
	else if( action == 90 && choice >= 1 && choice <= gothicDecorRewards.length )
	{
		// Invalidate the confirmation before handing out any reward.
		ClearGothicDecorSession( player );
		var pack = player.pack;
		if( pack.totalItemCount >= pack.maxItems || pack.weight >= pack.weightMax )
		{
			socket.SysMessage( "Make room in your backpack and use the token again." );
			return;
		}
		var reward = gothicDecorRewards[choice - 1];
		if( !GothicRewardAvailable( reward ))
		{
			socket.SysMessage( "This decoration is not available in the current shard era." );
			return;
		}
		var deed = CreateDFNItem( socket, player, reward[1], 1, "ITEM", true );
		if( !GothicDecorInBackpack( player, deed ) || pack.weight > pack.weightMax || pack.totalItemCount > pack.maxItems )
		{
			if( ValidateObject( deed ))
				deed.Delete();
			socket.SysMessage( "The decoration could not be delivered. Your token was not consumed." );
			return;
		}
		token.Delete();
		socket.SysMessage( "You have received the " + reward[0] + " deed." );
	}
}
