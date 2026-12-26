// Interactive Ember gothic decorations. Only placed, locked-down anchors run
// effects. The same house placement/redeeding script owns all addon pieces.
var gothicEffectsEnabled = true;
var gothicEffectScript = 7703;
var gothicProximityRange = 3;
var gothicEffectCooldown = 5000;
var gothicOfferingCooldown = 60000;

function GothicDecorAnchor( item )
{
	if( !ValidateObject( item ) || !item.GetTag( "VetDecorationPlaced" ))
		return null;
	var parent = Number( item.GetTag( "VetDecorationParent" ) || 0 );
	if( parent )
		item = CalcItemFromSer( parent );
	return ValidateObject( item ) ? item : null;
}

function GothicDecorActive( item )
{
	if( !gothicEffectsEnabled || !ValidateObject( item ) || !item.GetTag( "GothicDecorKind" ) ||
		!item.GetTag( "VetDecorationPlaced" ) || item.container || !item.isLockedDown )
		return false;
	var house = item.multi;
	return ValidateObject( house ) && !house.IsBoat() &&
		EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( String( item.GetTag( "VetRewardRequiredEra" ) || "ml" ));
}

function GothicDecorNear( item, player, range )
{
	return GothicDecorActive( item ) && ValidateObject( player ) && !player.dead && !player.npc && player.socket &&
		item.worldnumber == player.worldnumber && item.instanceID == player.instanceID &&
		Math.abs( item.z - player.z ) < 16 && item.InRange( player, range ) &&
		item.multi.IsInMulti( player ) && player.CanSee( item );
}

function GothicDecorArt( item, alternate )
{
	var choice = Number( item.GetTag( "VetDecorationChoice" ) || 0 );
	var art = String( item.GetTag( alternate ? "GothicDecorAltGraphics" : "vetDecorationGraphics" ) || "" ).split( "," );
	return parseInt( art[choice], 16 ) || 0;
}

function GothicDecorSetPortrait( item, alternate )
{
	var art = GothicDecorArt( item, alternate );
	if( art && item.id != art )
	{
		item.id = art;
		item.Refresh();
	}
}

function GothicDecorSchedulePortrait( item )
{
	var period = Number( item.GetTag( "GothicDecorPeriod" ) || 0 );
	if( period > 0 && GothicDecorActive( item ) && !item.GetJSTimer( 1, gothicEffectScript ))
		item.StartTimer( period, 1, gothicEffectScript );
}

// Called after the shared placement script has successfully locked down every
// piece. Only anchors receive movement detection; furniture ends get collision
// handling so walking over any part triggers the same shared cooldown.
function StartGothicDecor( item )
{
	if( !ValidateObject( item ) )
		return;
	var kind = String( item.GetTag( "GothicDecorKind" ) || "" );
	if( !kind )
		return;
	item.AddScriptTrigger( gothicEffectScript );
	item.SetMoreVar( "more", 1, kind == "portrait" || kind == "mirror" ? gothicProximityRange : 0 );
	if( kind == "bed" || kind == "seat" )
	{
		var children = String( item.GetTag( "VetDecorationChildren" ) || "" ).split( "," );
		for( var i = 0; i < children.length; i++ )
		{
			if( !Number( children[i] )) continue;
			var child = CalcItemFromSer( Number( children[i] ));
			if( ValidateObject( child ) && Number( child.GetTag( "VetDecorationParent" )) == item.serial )
				child.AddScriptTrigger( gothicEffectScript );
		}
	}
	if( kind == "portrait" )
	{
		GothicDecorSetPortrait( item, false );
		GothicDecorSchedulePortrait( item );
	}
}

function StopGothicDecor( item )
{
	for( var timer = 1; timer <= 3; timer++ )
		item.KillJSTimer( timer, gothicEffectScript );
	item.SetMoreVar( "more", 1, 0 );
	item.SetTempTag( "GothicDecorNextEffect", null );
	item.RemoveScriptTrigger( gothicEffectScript );
}

function GothicDecorBeginEffect( item )
{
	if( !GothicDecorActive( item ))
		return false;
	var now = Date.now();
	if( now < Number( item.GetTempTag( "GothicDecorNextEffect" ) || 0 ))
		return false;
	item.SetTempTag( "GothicDecorNextEffect", String( now + gothicEffectCooldown ));
	return true;
}

function GothicDecorPlay( item, player )
{
	if( !GothicDecorBeginEffect( item ))
		return;
	var kind = String( item.GetTag( "GothicDecorKind" ));
	switch( kind )
	{
		case "portrait":
			// Use the alternate ordinary Ember portrait in the same orientation.
			// Reactive portraits return to their original picture after a short beat.
			GothicDecorSetPortrait( item, item.id == GothicDecorArt( item, false ));
			item.SoundEffect( 452, true );
			item.StaticEffect( 0x373a, 8, 12 );
			if( !Number( item.GetTag( "GothicDecorPeriod" ) || 0 ))
			{
				item.KillJSTimer( 2, gothicEffectScript );
				item.StartTimer( 2200, 2, gothicEffectScript );
			}
			else GothicDecorSchedulePortrait( item );
			break;
		case "mirror":
			// The glass flashes as a visitor arrives; an echo follows the first pulse.
			item.StaticEffect( 0x375a, 8, 14 );
			item.SoundEffect( 0x0201, true );
			item.StartTimer( 650, 3, gothicEffectScript );
			break;
		case "fairy":
			// A short color-themed shimmer, without summoning a creature or pet.
			DoMovingEffect( item, item, 0x375a, 0, 14, false, item.color, 0 );
			item.SoundEffect( 0x01a2, true );
			item.StartTimer( 700, 3, gothicEffectScript );
			break;
		case "seat":
			item.SoundEffect( 452, true );
			item.StaticEffect( 0x374a, 8, 10 );
			break;
		case "bed":
			// The cursed furniture startles its visitor, but never damages them.
			item.SoundEffect( 472, true );
			if( ValidateObject( player ))
				player.StaticEffect( 0x374a, 8, 12 );
			break;
		case "altar":
			item.StaticEffect( 0x3709, 7, 16 );
			item.SoundEffect( 0x0206, true );
			item.StartTimer( 900, 3, gothicEffectScript );
			break;
	}
}

function onMoveDetect( item, player, rangeToChar, oldX, oldY )
{
	if( rangeToChar > gothicProximityRange || !GothicDecorNear( item, player, gothicProximityRange ) || player.visible != 0 )
		return true;
	var kind = String( item.GetTag( "GothicDecorKind" ));
	if( kind != "portrait" && kind != "mirror" )
		return true;
	if( Math.max( Math.abs( item.x - oldX ), Math.abs( item.y - oldY )) <= gothicProximityRange )
		return true;
	// Also recover a portrait timer after a script reload or a server restart.
	if( kind == "portrait" ) GothicDecorSchedulePortrait( item );
	GothicDecorPlay( item, player );
	return true;
}

function onCollide( socket, player, piece )
{
	var item = GothicDecorAnchor( piece );
	if( !socket || !GothicDecorNear( item, player, 3 ) || player.visible != 0 )
		return true;
	var kind = String( item.GetTag( "GothicDecorKind" ));
	if( kind == "seat" || kind == "bed" ) GothicDecorPlay( item, player );
	return true;
}

function UseGothicDecor( player, item )
{
	if( !GothicDecorNear( item, player, 3 ))
		return false;
	var socket = player.socket;
	var kind = String( item.GetTag( "GothicDecorKind" ));
	if( kind == "table" )
	{
		socket.SysMessage( "Use an axe to return the table to deed form." );
		return false;
	}
	if( kind == "altar" )
	{
		var house = item.multi;
		if( !( house.IsOwner( player ) || house.IsOnOwnerList( player )))
			return false;
		if( Date.now() < Number( item.GetTag( "GothicDecorOfferingReady" ) || 0 ))
		{
			socket.SysMessage( "The embers are still cooling." );
			return false;
		}
		player.SetTempTag( "GothicDecorOfferingAltar", item.serial );
		socket.CustomTarget( 0, "Choose nightshade in your backpack to offer one reagent." );
		return false;
	}
	GothicDecorPlay( item, player );
	return false;
}

function onCallback0( socket, reagent )
{
	var player = socket.currentChar;
	if( !ValidateObject( player )) return;
	var item = CalcItemFromSer( Number( player.GetTempTag( "GothicDecorOfferingAltar" ) || 0 ));
	player.SetTempTag( "GothicDecorOfferingAltar", null );
	if( socket.GetWord( 11 ) == 0xffff || !GothicDecorNear( item, player, 3 ) || item.GetTag( "GothicDecorKind" ) != "altar" )
		return;
	var house = item.multi;
	if( !( house.IsOwner( player ) || house.IsOnOwnerList( player )) || Date.now() < Number( item.GetTag( "GothicDecorOfferingReady" ) || 0 ))
		return;
	if( !ValidateObject( reagent ) || !reagent.isItem || reagent.id != 0x0f88 || reagent.amount < 1 ||
		!TriggerEvent( 7702, "GothicDecorInBackpack", player, reagent ))
	{
		socket.SysMessage( "Only nightshade in your own backpack can be offered." );
		return;
	}
	// The targeting prompt explicitly tells the player what will be consumed;
	// never accept arbitrary valuables or whole stacks of reagents.
	item.SetTag( "GothicDecorOfferingReady", String( Date.now() + gothicOfferingCooldown ));
	if( reagent.amount > 1 ) reagent.amount--;
	else reagent.Delete();
	GothicDecorPlay( item, player );
	socket.SysMessage( "The altar accepts your offering." );
}

function onTimer( item, timerID )
{
	if( !GothicDecorActive( item )) return;
	var kind = String( item.GetTag( "GothicDecorKind" ));
	if( timerID == 1 && kind == "portrait" )
	{
		var period = Number( item.GetTag( "GothicDecorPeriod" ) || 0 );
		if( period > 0 )
		{
			GothicDecorSetPortrait( item, item.id == GothicDecorArt( item, false ));
			item.StartTimer( period, 1, gothicEffectScript );
		}
	}
	else if( timerID == 2 && kind == "portrait" )
		GothicDecorSetPortrait( item, false );
	else if( timerID == 3 )
	{
		if( kind == "fairy" ) DoMovingEffect( item, item, 0x375a, 0, 10, false, item.color, 0 );
		else if( kind == "mirror" ) item.StaticEffect( 0x373a, 8, 12 );
		else if( kind == "altar" ) item.StaticEffect( 0x376a, 9, 16 );
	}
}
