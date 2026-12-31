/// <reference path="../../definitions.d.ts" />
// guild_system.js
//
// Player guild creation, administration and diplomacy.
// Script ID 7510 (see jse_fileassociations.scp).
// The engine stores guild records and their combat relations; this script
// controls the menus, permissions, invitations, elections and agreements.

// Guild configuration - pre-SE guilds continue to use a guildstone deed.
const guildConfig =
{
	modernEra: "se",
	registrationFee: 25000,
	nameLength: 20,
	abbreviationLength: 4,
	inviteSeconds: 120,
	rosterPageSize: 8,
	maxMembers: 500,
	tickMs: 15000,
	maxWarHours: 65535,
	maxWarKills: 65535
};

const guildRanks = [ "Ronin", "Member", "Emissary", "Warlord", "Guild Leader" ];
const guildScript = 7510;
let guildTextCount = 0;
let guildEntries = [];

function ModernGuilds()
{
	return EraStringToNum( GetServerSetting( "CoreShardEra" ) ) >= EraStringToNum( guildConfig.modernEra );
}

function IsGuildPlayer( pUser )
{
	return ValidateObject( pUser ) && !pUser.npc;
}

function CanUseGuildMenu( pUser )
{
	return IsGuildPlayer( pUser ) && pUser.socket && !pUser.dead;
}

function FindGuildByID( guildID )
{
	return GetGuilds().find( guild => guild.id === Number( guildID ) ) || null;
}

function IsMember( pUser, myGuild )
{
	return IsGuildPlayer( pUser ) && myGuild && myGuild.members.indexOf( pUser.serial ) !== -1 && pUser.guild &&
		   pUser.guild.id === myGuild.id;
}

function GetMemberGuild( pUser )
{
	return IsGuildPlayer( pUser ) && IsMember( pUser, pUser.guild ) ? pUser.guild : null;
}

function ReadGuildState( myGuild )
{
	let guildState = {};
	try
	{
		if( myGuild.scriptData )
			guildState = JSON.parse( decodeURIComponent( myGuild.scriptData ) );
	}
	catch( error )
	{
		guildState = {};
	}
	if( !guildState || typeof guildState !== "object" )
		guildState = {};
	if( !guildState.key )
		guildState.key = myGuild.id + ":" + Date.now() + ":" + RandomNumber( 1, 2000000000 );
	if( !guildState.proposals )
		guildState.proposals = {};
	if( !guildState.wars )
		guildState.wars = {};
	return guildState;
}

function SaveGuildState( myGuild, guildState )
{
	myGuild.scriptData = encodeURIComponent( JSON.stringify( guildState ) );
}

// Recruitment notices live alongside the other persistent guild settings.
function CanPublishGuildRecruitment( player, minimumMembers )
{
	if( !CanUseGuildMenu( player )) return false;
	const guild = GetMemberGuild( player );
	return !!( guild && ValidateObject( guild.master ) && guild.master.serial === player.serial && guild.members.length >= minimumMembers );
}

function PublishGuildRecruitment( player, minimumMembers, subject, body, expires )
{
	if( !CanPublishGuildRecruitment( player, minimumMembers )) return false;
	if( ( subject || body ) && !TriggerEvent( 8035, "onMessageBoardContent", player, subject, body, "guild recruitment" )) return false;
	const guild = GetMemberGuild( player );
	const state = ReadGuildState( guild );
	if( !subject && !body ) delete state.recruitmentNotice;
	else state.recruitmentNotice = { subject, body, expires };
	SaveGuildState( guild, state );
	return true;
}

function GetGuildRecruitmentNotices( minimumMembers )
{
	const rows = [];
	for( const guild of GetGuilds() )
	{
		if( guild.members.length < minimumMembers || !guild.scriptData ) continue;
		const entry = ReadGuildState( guild ).recruitmentNotice;
		if( !entry || !entry.subject || !entry.body || !( entry.expires > Date.now() )) continue;
		rows.push( [5, guild.name, entry.subject, "", entry.body] );
	}
	return rows;
}

// Faction membership is stored alongside the guild's existing persistent state.
// Never replace the rest of the guild record (alliances, wars, proposals, and key).
function SetGuildFactionState( myGuild, factionID, leaveAt )
{
	if( !myGuild ) return false;
	const guildState = ReadGuildState( myGuild );
	if( factionID )
	{
		guildState.factionID = factionID;
		guildState.factionLeaveAt = leaveAt || 0;
	}
	else
	{
		delete guildState.factionID;
		delete guildState.factionLeaveAt;
	}
	SaveGuildState( myGuild, guildState );
	return true;
}

function CanGuildChangeFaction( myGuild, factionID )
{
	if( !myGuild || myGuild.type !== 0 ) return false;
	for( let otherGuild of GetGuilds() )
	{
		if( otherGuild.id === myGuild.id ) continue;
		if( !ModernGuilds() && ( myGuild.IsAtWar( otherGuild ) || otherGuild.IsAtWar( myGuild ))) return false;
		if( myGuild.IsAlly( otherGuild ) || otherGuild.IsAlly( myGuild ))
		{
			if( TriggerEvent( 7511, "GetGuildFactionID", otherGuild ) !== factionID || ReadGuildState( otherGuild ).factionLeaveAt ) return false;
		}
	}
	const alliance = ReadGuildState( myGuild ).alliance;
	if( alliance && GetAllianceGuilds( alliance ).some( otherGuild => otherGuild.id !== myGuild.id &&
		( TriggerEvent( 7511, "GetGuildFactionID", otherGuild ) !== factionID || ReadGuildState( otherGuild ).factionLeaveAt ))) return false;
	return true;
}

function EndFactionGuildAlliances( myGuild )
{
	// Only faction-dependent alliances are ended on an individual guild resignation.
	// The global faction-off cleanup does not call this function.
	if( ReadGuildState( myGuild ).alliance ) LeaveGuildAlliance( myGuild );
	for( let otherGuild of GetGuilds() )
	{
		if( otherGuild.id !== myGuild.id && ( myGuild.IsAlly( otherGuild ) || otherGuild.IsAlly( myGuild )))
		{
			SetGuildRelation( myGuild.id, otherGuild.id, 0 );
			SetGuildRelation( otherGuild.id, myGuild.id, 0 );
		}
	}
}

function GetGuildKey( myGuild )
{
	let guildState = ReadGuildState( myGuild );
	if( !myGuild.scriptData )
		SaveGuildState( myGuild, guildState );
	return guildState.key;
}

function GetGuildRank( pUser, myGuild )
{
	if( !IsMember( pUser, myGuild ) )
		return -1;
	if( ValidateObject( myGuild.master ) && myGuild.master.serial === pUser.serial )
		return 4;
	if( !ModernGuilds() )
		return 1;
	let rank = pUser.GetTag( "GuildRank" );
	// Existing guild members migrate as ordinary voting members; newly accepted players are Ronin.
	return rank === null || rank === undefined || pUser.GetTag( "GuildRankKey" ) !== GetGuildKey( myGuild )
			   ? 1
			   : Math.max( 0, Math.min( 3, Number( rank ) || 0 ) );
}

function SetGuildRank( pUser, myGuild, rank )
{
	pUser.SetTag( "GuildRank", rank );
	pUser.SetTag( "GuildRankKey", GetGuildKey( myGuild ) );
}

function CanInviteGuildMember( pUser, myGuild )
{
	return GetGuildRank( pUser, myGuild ) >= ( ModernGuilds() ? 2 : 1 );
}

function CanManageDiplomacy( pUser, myGuild )
{
	return GetGuildRank( pUser, myGuild ) >= ( ModernGuilds() ? 3 : 4 );
}

function SendGuildMessage( myGuild, message )
{
	for( let memberSerial of myGuild.members )
	{
		let pMember = CalcCharFromSer( memberSerial );
		if( IsMember( pMember, myGuild ) && pMember.socket )
			pMember.SysMessage( message );
	}
}

function TrimGuildText( value, max )
{
	return String( value === undefined || value === null ? "" : value ).trim().slice( 0, max );
}

function SanitizeGuildText( value, max )
{
	return TrimGuildText( value, max ).replace( /[\r\n{}<>]/g, "" ).replace( /\/\//g, "/" );
}

function GuildNameAvailable( name, abbreviation, except )
{
	return !GetGuilds().some( myGuild => myGuild.id !== except && ( myGuild.name.toLowerCase() === name.toLowerCase() ||
																	myGuild.abbreviation.toLowerCase() === abbreviation.toLowerCase() ) );
}

function ValidGuildName( name, abbreviation )
{
	return name.length > 0 && name.length <= guildConfig.nameLength && /^[A-Za-z ]+$/.test( name ) && abbreviation.length > 0 &&
		   abbreviation.length <= guildConfig.abbreviationLength && /^[A-Za-z0-9!$%*+\-?@#]+$/.test( abbreviation );
}

function IsInPlayerPack( pUser, item )
{
	let owner = ValidateObject( item ) ? GetPackOwner( item, 0 ) : null;
	return ValidateObject( owner ) && owner.serial === pUser.serial;
}

function SetGuildMenuContext( pUser, menuPage, myGuild, menuDetails )
{
	pUser.SetTempTag(
		"GuildMenu",
		JSON.stringify(
			{ page : menuPage, id : myGuild ? myGuild.id : -1, key : myGuild ? GetGuildKey( myGuild ) : "", extra : menuDetails || {} } ) );
}

function GetGuildMenuContext( pUser )
{
	try
	{
		return JSON.parse( String( pUser.GetTempTag( "GuildMenu" ) ) );
	}
	catch( error )
	{
		return null;
	}
}

function CreateGuildGump( title, height )
{
	guildTextCount = 0;
	guildEntries = [];
	let guildGump = new Gump;
	guildGump.AddPage( 0 );
	guildGump.AddBackground( 0, 0, 560, height || 430, 5054 );
	AddGuildText( guildGump, 22, 15, title, 0x481 );
	return guildGump;
}

function AddGuildText( guildGump, xPos, yPos, label, hue )
{
	guildGump.AddText( xPos, yPos, hue === undefined ? 0 : hue, String( label ) || " " );
	guildTextCount++;
}

function AddGuildButton( guildGump, xPos, yPos, buttonID, label )
{
	guildGump.AddButton( xPos, yPos, 4005, 4007, 1, 0, buttonID );
	AddGuildText( guildGump, xPos + 34, yPos, label );
}

function AddGuildTextEntry( guildGump, xPos, yPos, width, entryID, value, maxLength )
{
	guildGump.AddBackground( xPos - 3, yPos - 2, width + 6, 25, 3000 );
	guildEntries.push( [ xPos, yPos, width, entryID, String( value || " " ), maxLength ] );
}
// The native entry method appends a string without incrementing its text count.
// Emit all editable fields after labels to preserve client text-table indices.
function SendGuildGump( guildGump, pUser )
{
	for( let textEntry of guildEntries )
		guildGump.AddTextEntryLimited( textEntry[0], textEntry[1], textEntry[2], 20, 0, textEntry[3], guildTextCount++, textEntry[4],
									   textEntry[5] );
	guildEntries = [];
	guildGump.Send( pUser.socket );
	guildGump.Free();
}

function AddGuildMenuTabs( guildGump )
{
	AddGuildButton( guildGump, 20, 47, 10, "My Guild" );
	AddGuildButton( guildGump, 190, 47, 11, "Roster" );
	AddGuildButton( guildGump, 375, 47, 12, "Diplomacy" );
}

function OpenGuildMenu( pUser, iDeed )
{
	if( !CanUseGuildMenu( pUser ) )
		return false;
	let guild = GetMemberGuild( pUser );
	if( guild )
	{
		DisplayGuildInfoGump( pUser, guild );
		return true;
	}
	if( pUser.guild )
	{
		pUser.SysMessage( "Your guild candidacy is awaiting approval." );
		return true;
	}
	let invitation = GetPendingGuildInvite( pUser );
	if( invitation )
	{
		DisplayGuildInvitationGump( pUser, invitation );
		return true;
	}
	if( !ModernGuilds() && !ValidateObject( iDeed ) )
	{
		pUser.SysMessage( "Use a guildstone deed in a house you own to found a guild." );
		return true;
	}
	DisplayGuildCreationGump( pUser, iDeed );
	return true;
}

function DisplayGuildCreationGump( pUser, iDeed )
{
	let guildGump = CreateGuildGump( "Found a guild", 280 );
	let modernGuilds = ModernGuilds();
	AddGuildText( guildGump, 22, 48,
				  modernGuilds ? "Registration: " + guildConfig.registrationFee + " gold" : "Registration: guildstone deed" );
	AddGuildText( guildGump, 22, 88, "Guild name" );
	AddGuildTextEntry( guildGump, 180, 88, 340, 0, "", guildConfig.nameLength );
	AddGuildText( guildGump, 22, 126, "Abbreviation" );
	AddGuildTextEntry( guildGump, 180, 126, 100, 1, "", guildConfig.abbreviationLength );
	AddGuildButton( guildGump, 22, 172, 101, pUser.GetTag( "GuildIgnoreInvites" ) ? "Accept invitations" : "Ignore invitations" );
	AddGuildButton( guildGump, 22, 220, 100, "Create guild" );
	SetGuildMenuContext( pUser, "create", null, { deed : ValidateObject( iDeed ) ? iDeed.serial : 0 } );
	SendGuildGump( guildGump, pUser );
}

function CreateGuildStone( pUser, guild )
{
	let iStone = CreateBlankItem( pUser.socket, pUser, 1, guild.name, 0x0ED5, 0, "ITEM", false );
	if( !ValidateObject( iStone ) )
		return null;
	iStone.type = 202;
	iStone.more = guild.id;
	iStone.movable = 2;
	iStone.decayable = false;
	iStone.wipable = false;
	iStone.SetLocation( pUser.x, pUser.y, pUser.z, pUser.worldnumber, pUser.instanceID );
	guild.stone = iStone;
	return iStone;
}

function CreateGuild( pUser, menuContext, name, abbreviation )
{
	if( TriggerEvent( 7511, "CanFoundFactionGuild", pUser ) !== true )
	{
		pUser.SysMessage( "You cannot found a guild while your faction resignation is pending." );
		return;
	}
	if( pUser.guild || !ValidGuildName( name, abbreviation ) || !GuildNameAvailable( name, abbreviation, -1 ) )
	{
		pUser.SysMessage( "Enter an available name and abbreviation using valid characters." );
		return;
	}
	let modernGuilds = ModernGuilds(), iDeed = menuContext.deed ? CalcItemFromSer( menuContext.deed ) : null;
	if( !modernGuilds &&
		( !IsInPlayerPack( pUser, iDeed ) || iDeed.id !== 0x14F0 || !TriggerEvent( 5022, "CanPlaceGuildStone", pUser, iDeed ) ) )
		return;
	let iBankBox = pUser.FindItemLayer( 29 ), registrationFee = guildConfig.registrationFee;
	let packGold = pUser.ResourceCount( 0x0EED ), bankGold = ValidateObject( iBankBox ) ? iBankBox.ResourceCount( 0x0EED ) : 0;
	if( modernGuilds && packGold + bankGold < registrationFee )
	{
		pUser.SysMessage( "You need " + registrationFee + " gold in your backpack or bank." );
		return;
	}
	let newGuild = CreateNewGuild();
	if( !newGuild )
	{
		pUser.SysMessage( "Unable to allocate a guild." );
		return;
	}
	newGuild.name = name;
	newGuild.abbreviation = abbreviation;
	newGuild.charter = "";
	newGuild.webPage = "";
	GetGuildKey( newGuild );
	if( !modernGuilds && !CreateGuildStone( pUser, newGuild ) )
	{
		DeleteEmptyGuild( newGuild.id );
		pUser.SysMessage( "Unable to place the guildstone." );
		return;
	}
	if( !newGuild.AddMember( pUser ) )
	{
		if( ValidateObject( newGuild.stone ) )
			newGuild.stone.Delete();
		DeleteEmptyGuild( newGuild.id );
		return;
	}
	if( modernGuilds )
	{
		let goldFromPack = Math.min( packGold, registrationFee ), goldFromBank = registrationFee - goldFromPack;
		let goldPaid = goldFromPack > 0 ? pUser.UseResource( goldFromPack, 0x0EED ) : 0;
		if( goldFromBank > 0 )
			goldPaid += iBankBox.UseResource( goldFromBank, 0x0EED );
		if( goldPaid !== registrationFee )
		{
			if( goldPaid > 0 )
				CreateDFNItem( pUser.socket, pUser, "0x0EED", goldPaid, "ITEM", true );
			newGuild.RemoveMember( pUser );
			DeleteEmptyGuild( newGuild.id );
			pUser.SysMessage( "Payment could not be completed." );
			return;
		}
	}
	else
		iDeed.Delete();
	newGuild.master = pUser;
	TriggerEvent( 7511, "EnrollCreatedFactionGuild", pUser, newGuild );
	SetGuildRank( pUser, newGuild, 3 );
	pUser.guildFealty = pUser.serial;
	pUser.guildToggle = true;
	pUser.Refresh();
	pUser.SysMessage( "Your guild has been founded." );
	GuildLogin( pUser );
	DisplayGuildInfoGump( pUser, newGuild );
}

function DisplayGuildInfoGump( pUser, guild )
{
	if( !IsMember( pUser, guild ) )
		return;
	ExpireGuildWars( guild );
	let guildGump = CreateGuildGump( guild.name + " [" + guild.abbreviation + "]", 470 ), rank = GetGuildRank( pUser, guild ),
		modernGuilds = ModernGuilds();
	AddGuildMenuTabs( guildGump );
	AddGuildText( guildGump, 22, 88, "Your rank: " + guildRanks[rank] );
	AddGuildText( guildGump, 300, 88, "Members: " + guild.numMembers );
	let pGuildLeader = guild.master;
	AddGuildText( guildGump, 22, 116, "Leader: " + ( ValidateObject( pGuildLeader ) ? pGuildLeader.name : "Vacant" ) );
	let guildState = ReadGuildState( guild );
	AddGuildText( guildGump, 22, 144,
				  modernGuilds ? "Alliance: " + ( guildState.alliance ? guildState.alliance.name : "None" )
							   : "Guild type: " + [ "Standard", "Order", "Chaos" ][guild.type] );
	AddGuildText( guildGump, 22, 174, "Charter: " + SanitizeGuildText( guild.charter, 50 ) );
	AddGuildText( guildGump, 22, 200, "Website: " + SanitizeGuildText( guild.webPage, 50 ) );
	AddGuildButton( guildGump, 22, 234, 20, pUser.guildToggle ? "Hide guild title" : "Show guild title" );
	if( rank === 4 )
	{
		AddGuildButton( guildGump, 275, 234, 21, "Edit guild information" );
		if( !modernGuilds )
			AddGuildButton( guildGump, 275, 270, 24, "Move guildstone" );
	}
	if( modernGuilds )
		AddGuildButton( guildGump, 22, 270, 25,
						pUser.GetTag( "GuildIgnoreInvites" ) ? "Accept future invitations" : "Ignore future invitations" );
	const factionLabel = TriggerEvent( 7511, "GetGuildFactionLabel", guild );
	if( factionLabel )
	{
		AddGuildText( guildGump, 22, 306, "Faction: " + factionLabel );
		if( rank === 4 && guildState.factionID )
			AddGuildButton( guildGump, 22, 335, 26, guildState.factionLeaveAt ? "Cancel faction resignation" : "Resign guild from faction" );
		else if( rank === 4 && guild.type === 0 )
			AddGuildText( guildGump, 22, 335, "Enlist at a faction stronghold stone." );
	}
	AddGuildButton( guildGump, 22, 405, 22, "Resign from guild" );
	SetGuildMenuContext( pUser, "info", guild );
	SendGuildGump( guildGump, pUser );
}

function DisplayGuildEditGump( pUser, guild )
{
	if( GetGuildRank( pUser, guild ) !== 4 )
		return;
	let guildGump = CreateGuildGump( "Guild information", 350 );
	if( !ModernGuilds() )
	{
		AddGuildText( guildGump, 22, 53, "Name / abbreviation" );
		AddGuildTextEntry( guildGump, 185, 53, 245, 0, guild.name, 20 );
		AddGuildTextEntry( guildGump, 442, 53, 85, 1, guild.abbreviation, 4 );
	}
	else
		AddGuildText( guildGump, 22, 53, guild.name + " [" + guild.abbreviation + "]" );
	AddGuildText( guildGump, 22, 96, "Charter" );
	AddGuildTextEntry( guildGump, 110, 96, 415, 2, guild.charter, 50 );
	AddGuildText( guildGump, 22, 131, "Website" );
	AddGuildTextEntry( guildGump, 110, 131, 415, 3, guild.webPage, 50 );
	if( !ModernGuilds() && !TriggerEvent( 7511, "GetGuildFactionID", guild ))
	{
		AddGuildButton( guildGump, 22, 180, 114, "Standard" );
		AddGuildButton( guildGump, 190, 180, 115, "Order" );
		AddGuildButton( guildGump, 355, 180, 116, "Chaos" );
	}
	AddGuildButton( guildGump, 22, 245, 113, "Save changes" );
	AddGuildButton( guildGump, 270, 245, 10, "Back" );
	SetGuildMenuContext( pUser, "edit", guild );
	SendGuildGump( guildGump, pUser );
}

function DisplayGuildRosterGump( pUser, guild, page )
{
	if( !IsMember( pUser, guild ) )
		return;
	let memberSerials = guild.members, pageSize = guildConfig.rosterPageSize;
	page = Math.max( 0, Math.min( Math.max( 0, Math.ceil( memberSerials.length / pageSize ) - 1 ), Number( page ) || 0 ) );
	let guildGump = CreateGuildGump( "Guild roster", 480 );
	AddGuildMenuTabs( guildGump );
	let visibleRows = memberSerials.slice( page * pageSize, page * pageSize + pageSize );
	AddGuildText( guildGump, 55, 84, "Member" );
	AddGuildText( guildGump, 205, 84, "Rank" );
	AddGuildText( guildGump, 352, 84, "Last seen" );
	for( let rowIndex = 0; rowIndex < visibleRows.length; rowIndex++ )
	{
		let pGuildMember = CalcCharFromSer( visibleRows[rowIndex] ), y = 112 + rowIndex * 32;
		if( !IsMember( pGuildMember, guild ) )
			continue;
		AddGuildButton( guildGump, 22, y, 200 + rowIndex, pGuildMember.name.slice( 0, 22 ) );
		AddGuildText( guildGump, 205, y, guildRanks[GetGuildRank( pGuildMember, guild )] );
		AddGuildText( guildGump, 352, y, pGuildMember.online ? "Online" : String( pGuildMember.lastOn || "Unknown" ).slice( 0, 20 ) );
	}
	if( page > 0 )
		AddGuildButton( guildGump, 22, 377, 30, "Previous" );
	if( ( page + 1 ) * pageSize < memberSerials.length )
		AddGuildButton( guildGump, 360, 377, 31, "Next" );
	if( CanInviteGuildMember( pUser, guild ) )
		AddGuildButton( guildGump, 22, 416, 32, "Invite player" );
	if( GetGuildRank( pUser, guild ) === 4 && guild.numRecruits > 0 )
		AddGuildButton( guildGump, 270, 416, 33, "Candidates (" + guild.numRecruits + ")" );
	SetGuildMenuContext( pUser, "roster", guild, { page : page, rows : visibleRows } );
	SendGuildGump( guildGump, pUser );
}

function DisplayGuildMemberGump( pUser, guild, pMember )
{
	if( !IsMember( pUser, guild ) || !IsMember( pMember, guild ) )
		return;
	let guildGump = CreateGuildGump( "Member details", 375 ), playerRank = GetGuildRank( pUser, guild ),
		memberRank = GetGuildRank( pMember, guild );
	AddGuildText( guildGump, 22, 55, pMember.name );
	AddGuildText( guildGump, 22, 82, "Rank: " + guildRanks[memberRank] );
	AddGuildText( guildGump, 22, 111, "Title: " + pMember.guildTitle );
	if( pMember.serial !== pUser.serial && playerRank >= 1 && memberRank >= 1 )
		AddGuildButton( guildGump, 22, 148, 40, "Vote for leader" );
	if( playerRank === 4 && pMember.serial !== pUser.serial )
	{
		if( ModernGuilds() )
		{
			if( memberRank < 3 )
				AddGuildButton( guildGump, 22, 184, 41, "Promote" );
			if( memberRank > 0 )
				AddGuildButton( guildGump, 220, 184, 42, "Demote" );
		}
		AddGuildButton( guildGump, 22, 220, 43, "Transfer leadership" );
		AddGuildButton( guildGump, 220, 220, 44, "Dismiss member" );
	}
	if( playerRank === 4 || pMember.serial === pUser.serial )
	{
		AddGuildTextEntry( guildGump, 22, 260, 350, 0, pMember.guildTitle, 25 );
		AddGuildButton( guildGump, 398, 260, 45, "Set title" );
	}
	AddGuildButton( guildGump, 22, 315, 11, "Back to roster" );
	SetGuildMenuContext( pUser, "member", guild, { serial : pMember.serial } );
	SendGuildGump( guildGump, pUser );
}

function DisplayGuildConfirmationGump( pUser, guild, action, serial, label )
{
	let guildGump = CreateGuildGump( "Confirm guild action", 160 );
	AddGuildText( guildGump, 22, 55, label );
	AddGuildButton( guildGump, 22, 100, 46, "Confirm" );
	AddGuildButton( guildGump, 250, 100, 10, "Cancel" );
	SetGuildMenuContext( pUser, "confirm", guild, { action : action, serial : serial } );
	SendGuildGump( guildGump, pUser );
}

function ElectGuildLeader( guild, forceElection )
{
	let members = guild.members.map( serial => CalcCharFromSer( serial ) ).filter( pCandidate => IsMember( pCandidate, guild ) );
	let voters = members.filter( pCandidate => GetGuildRank( pCandidate, guild ) >= 1 );
	if( !voters.length )
		voters = members;
	if( !voters.length )
		return;
	let pCurrentLeader = ValidateObject( guild.master ) && IsMember( guild.master, guild ) ? guild.master : null;
	let pElectedLeader = pCurrentLeader || voters[0], highestVoteCount = 0;
	for( let pMember of voters )
	{
		let voteCount = voters.filter( pVoter => pVoter.guildFealty === pMember.serial ).length;
		if( voteCount > highestVoteCount )
		{
			pElectedLeader = pMember;
			highestVoteCount = voteCount;
		}
	}
	if( forceElection || highestVoteCount > voters.length / 2 )
	{
		if( pCurrentLeader && pCurrentLeader.serial !== pElectedLeader.serial )
			SetGuildRank( pCurrentLeader, guild, 3 );
		guild.master = pElectedLeader;
		SetGuildRank( pElectedLeader, guild, 3 );
		SendGuildMessage( guild, pElectedLeader.name + " is the guild leader." );
	}
}

function RemoveGuildMember( guild, pMember )
{
	if( !IsMember( pMember, guild ) )
		return;
	let guildID = guild.id, wasLeader = GetGuildRank( pMember, guild ) === 4;
	if( !guild.RemoveMember( pMember ) )
		return;
	pMember.guildTitle = "";
	pMember.guildFealty = 0xFFFFFFFF;
	pMember.guildToggle = false;
	pMember.SetTag( "GuildRank", null );
	pMember.SetTag( "GuildRankKey", null );
	pMember.Refresh();
	if( pMember.socket )
		pMember.SysMessage( "You are no longer a member of " + guild.name + "." );
	if( guild.numMembers === 0 )
	{
		LeaveGuildAlliance( guild );
		for( let otherGuild of GetGuilds() )
			if( otherGuild.id !== guildID )
				EndGuildWar( guild, otherGuild, false );
		if( ValidateObject( guild.stone ) )
			guild.stone.Delete();
		DeleteEmptyGuild( guildID );
	}
	else if( wasLeader )
		ElectGuildLeader( guild, true );
}

function GetPendingGuildInvite( pUser )
{
	if( pUser.guild )
		return null;
	let invitationData;
	try
	{
		invitationData = JSON.parse( String( pUser.GetTempTag( "GuildInvite" ) ) );
	}
	catch( error )
	{
		return null;
	}
	if( !invitationData || invitationData.expires < Date.now() )
		return null;
	let myGuild = FindGuildByID( invitationData.id ), pInviter = CalcCharFromSer( invitationData.inviter );
	return myGuild && GetGuildKey( myGuild ) === invitationData.key && CanInviteGuildMember( pInviter, myGuild )
			   ? { guild : myGuild, inviter : pInviter, expires : invitationData.expires }
			   : null;
}

function DisplayGuildInvitationGump( pUser, invitation )
{
	let guildGump = CreateGuildGump( "Guild invitation", 190 );
	AddGuildText( guildGump, 22, 55, invitation.inviter.name + " invites you to " + invitation.guild.name + "." );
	const factionID = TriggerEvent( 7511, "GetGuildFactionID", invitation.guild );
	if( factionID ) AddGuildText( guildGump, 22, 82, "Membership also enlists you in " + TriggerEvent( 7511, "GetGuildFactionLabel", invitation.guild ) + "." );
	else AddGuildText( guildGump, 22, 82, "Joining a guild can change your PvP relationships." );
	AddGuildButton( guildGump, 22, 132, 50, "Accept" );
	AddGuildButton( guildGump, 275, 132, 51, "Decline" );
	SetGuildMenuContext( pUser, "invite", null );
	SendGuildGump( guildGump, pUser );
}

function onCallback0( pSocket, pTarget )
{
	let pUser = pSocket.currentChar, context = GetGuildMenuContext( pUser ), guild = GetMemberGuild( pUser );
	if( !CanUseGuildMenu( pUser ) || pSocket.GetByte( 11 ) === 255 || !context || context.page !== "target" || !guild ||
		context.key !== GetGuildKey( guild ) || !CanInviteGuildMember( pUser, guild ) )
		return;
	pUser.SetTempTag( "GuildMenu", null );
	if( !CanUseGuildMenu( pTarget ) || pTarget.serial === pUser.serial || pTarget.guild || pTarget.GetTag( "GuildIgnoreInvites" ) ||
		GetPendingGuildInvite( pTarget ) || !pUser.InRange( pTarget, 12 ) || pUser.worldnumber !== pTarget.worldnumber ||
		pUser.instanceID !== pTarget.instanceID )
	{
		pUser.SysMessage( "That player cannot be invited." );
		return;
	}
	if( TriggerEvent( 7511, "CanJoinFactionGuild", pTarget, guild ) !== true )
	{
		pUser.SysMessage( "That player is not eligible for this guild's faction affiliation." );
		return;
	}
	pTarget.SetTempTag( "GuildInvite", JSON.stringify( {
		id : guild.id,
		key : GetGuildKey( guild ),
		inviter : pUser.serial,
		expires : Date.now() + guildConfig.inviteSeconds * 1000
	} ) );
	pUser.SysMessage( "Invitation sent to " + pTarget.name + "." );
	DisplayGuildInvitationGump( pTarget, GetPendingGuildInvite( pTarget ) );
	DisplayGuildRosterGump( pUser, guild, 0 );
}

function AcceptGuildInvitation( pUser )
{
	let invite = GetPendingGuildInvite( pUser );
	pUser.SetTempTag( "GuildInvite", null );
	if( !invite || pUser.guild )
		return;
	let newGuild = invite.guild;
	if( TriggerEvent( 7511, "CanJoinFactionGuild", pUser, newGuild ) !== true )
	{
		pUser.SysMessage( "You are not eligible for this guild's faction affiliation." );
		return;
	}
	if( newGuild.numMembers + newGuild.numRecruits >= guildConfig.maxMembers )
	{
		pUser.SysMessage( "The guild is full." );
		return;
	}
	if( !ModernGuilds() )
	{
		if( newGuild.AddRecruit( pUser ) )
		{
			pUser.SysMessage( "Your application is awaiting the guild leader's approval." );
			SendGuildMessage( newGuild, pUser.name + " is a candidate for membership." );
		}
		return;
	}
	if( newGuild.AddMember( pUser ) )
	{
		if( TriggerEvent( 7511, "EnrollGuildRecruit", pUser, newGuild ) !== true )
		{
			RemoveGuildMember( newGuild, pUser );
			pUser.SysMessage( "Faction enrollment could not be completed." );
			return;
		}
		SetGuildRank( pUser, newGuild, 0 );
		pUser.guildToggle = true;
		pUser.guildFealty = pUser.serial;
		pUser.Refresh();
		SendGuildMessage( newGuild, pUser.name + " has joined the guild." );
		GuildLogin( pUser );
		DisplayGuildInfoGump( pUser, newGuild );
	}
}

function DisplayGuildCandidatesGump( pUser, guild, page )
{
	if( GetGuildRank( pUser, guild ) !== 4 )
		return;
	let guildGump = CreateGuildGump( "Guild candidates", 420 ), pageSize = 8,
		candidateSerials = guild.recruits.slice( page * pageSize, ( page + 1 ) * pageSize );
	for( let rowIndex = 0; rowIndex < candidateSerials.length; rowIndex++ )
	{
		let pCandidate = CalcCharFromSer( candidateSerials[rowIndex] );
		if( !IsGuildPlayer( pCandidate ) )
			continue;
		AddGuildText( guildGump, 22, 55 + rowIndex * 34, pCandidate.name );
		AddGuildButton( guildGump, 210, 55 + rowIndex * 34, 300 + rowIndex, "Accept" );
		AddGuildButton( guildGump, 375, 55 + rowIndex * 34, 320 + rowIndex, "Decline" );
	}
	if( page > 0 )
		AddGuildButton( guildGump, 22, 342, 34, "Previous" );
	if( ( page + 1 ) * pageSize < guild.numRecruits )
		AddGuildButton( guildGump, 200, 342, 35, "Next" );
	AddGuildButton( guildGump, 390, 342, 11, "Roster" );
	SetGuildMenuContext( pUser, "candidates", guild, { page : page, rows : candidateSerials } );
	SendGuildGump( guildGump, pUser );
}

// Diplomacy state is persistent guild metadata, not player tags. A proposal is
// never an active combat relation until accepted by the other guild.
function GetAllianceGuilds( alliance )
{
	return alliance ? GetGuilds().filter( guild => {
		let guildAlliance = ReadGuildState( guild ).alliance;
		return guildAlliance && guildAlliance.key === alliance.key;
	} )
					: [];
}

function IsAllianceLeader( myGuild )
{
	let guildAlliance = ReadGuildState( myGuild ).alliance;
	return !guildAlliance || guildAlliance.leader === myGuild.id;
}

function LeaveGuildAlliance( myGuild )
{
	let guildState = ReadGuildState( myGuild ), guildAlliance = guildState.alliance;
	if( !guildAlliance )
		return;
	let remainingGuilds = GetAllianceGuilds( guildAlliance ).filter( otherGuild => otherGuild.id !== myGuild.id );
	delete guildState.alliance;
	SaveGuildState( myGuild, guildState );
	for( let otherGuild of remainingGuilds )
	{
		SetGuildRelation( myGuild.id, otherGuild.id, 0 );
		SetGuildRelation( otherGuild.id, myGuild.id, 0 );
		let otherGuildState = ReadGuildState( otherGuild );
		if( remainingGuilds.length < 2 )
			delete otherGuildState.alliance;
		else if( guildAlliance.leader === myGuild.id )
			otherGuildState.alliance.leader = remainingGuilds[0].id;
		SaveGuildState( otherGuild, otherGuildState );
	}
}

function EndGuildWar( sourceGuild, targetGuild, notify )
{
	let sourceState = ReadGuildState( sourceGuild ), targetState = ReadGuildState( targetGuild ),
		wasAtWar = sourceGuild.IsAtWar( targetGuild ) || targetGuild.IsAtWar( sourceGuild );
	if( !wasAtWar && !sourceState.wars[targetGuild.id] && !targetState.wars[sourceGuild.id] )
		return;
	delete sourceState.wars[targetGuild.id];
	delete targetState.wars[sourceGuild.id];
	SaveGuildState( sourceGuild, sourceState );
	SaveGuildState( targetGuild, targetState );
	if( wasAtWar )
	{
		SetGuildRelation( sourceGuild.id, targetGuild.id, 0 );
		SetGuildRelation( targetGuild.id, sourceGuild.id, 0 );
		if( notify )
		{
			SendGuildMessage( sourceGuild, "War with " + targetGuild.name + " has ended." );
			SendGuildMessage( targetGuild, "War with " + sourceGuild.name + " has ended." );
		}
	}
}

function ExpireGuildWars( myGuild )
{
	let guildState = ReadGuildState( myGuild );
	for( let otherGuildID of Object.keys( guildState.wars ) )
	{
		let war = guildState.wars[otherGuildID], otherGuild = FindGuildByID( otherGuildID );
		if( !otherGuild || GetGuildKey( otherGuild ) !== war.key )
		{
			delete guildState.wars[otherGuildID];
			SaveGuildState( myGuild, guildState );
		}
		else if( war.end && Date.now() >= war.end )
			EndGuildWar( myGuild, otherGuild, true );
	}
}

function GuildLogin( pUser )
{
	let myGuild = GetMemberGuild( pUser );
	if( myGuild )
	{
		ExpireGuildWars( myGuild );
		if( !pUser.GetTempTag( "GuildTick" ) )
		{
			pUser.SetTempTag( "GuildTick", 1 );
			pUser.StartTimer( guildConfig.tickMs, 1, guildScript );
		}
	}
}

function GuildLogout( pUser )
{
	if( IsGuildPlayer( pUser ) )
	{
		pUser.KillJSTimer( 1, guildScript );
		pUser.SetTempTag( "GuildTick", null );
		pUser.SetTempTag( "GuildInvite", null );
		pUser.SetTempTag( "GuildMenu", null );
	}
}

function GuildSpeech( pUser, speech, speechType )
{
	if( !IsGuildPlayer( pUser ) )
		return true;
	if( speechType === 0x0D || speechType === 0x0E )
	{
		let guild = GetMemberGuild( pUser );
		if( !guild )
		{
			pUser.SysMessage( "You are not a guild member." );
			return false;
		}
		let message = TrimGuildText( speech, 200 );
		if( !message )
			return false;
		if( !ModernGuilds() )
		{
			pUser.SysMessage( "Guild chat is unavailable in this era." );
			return false;
		}
		if( speechType === 0x0D )
			SendGuildMessage( guild, "[Guild] " + pUser.name + ": " + message );
		else
		{
			let guildAlliance = ReadGuildState( guild ).alliance;
			if( !guildAlliance )
				pUser.SysMessage( "Your guild is not in an alliance." );
			else
				for( let otherGuild of GetAllianceGuilds( guildAlliance ) )
					SendGuildMessage( otherGuild, "[Alliance] " + pUser.name + ": " + message );
		}
		return false;
	}
	let words = String( speech ).trim().toLowerCase();
	if( words === "guilds" && ModernGuilds() )
	{
		OpenGuildMenu( pUser );
		return false;
	}
	if( words === "i resign from my guild" )
	{
		let guild = GetMemberGuild( pUser );
		if( guild && CanUseGuildMenu( pUser ) )
			DisplayGuildConfirmationGump( pUser, guild, "resign", pUser.serial, "Leave your guild?" );
		else if( pUser.guild && pUser.guild.recruits.indexOf( pUser.serial ) !== -1 )
		{
			pUser.guild.RemoveRecruit( pUser );
			pUser.SysMessage( "Your guild application was withdrawn." );
		}
		return false;
	}
	return true;
}

function onTimer( pUser, timerID )
{
	if( timerID !== 1 || !IsGuildPlayer( pUser ) )
		return;
	let myGuild = GetMemberGuild( pUser );
	if( !myGuild || !pUser.online )
	{
		pUser.SetTempTag( "GuildTick", null );
		return;
	}
	ExpireGuildWars( myGuild );
	TriggerEvent( 7511, "FactionGuildTick", myGuild );
	pUser.StartTimer( guildConfig.tickMs, 1, guildScript );
}

function GuildKill( attacker, victim )
{
	if( !IsGuildPlayer( attacker ) || !IsGuildPlayer( victim ) || attacker.serial === victim.serial )
		return;
	let attackerGuild = GetMemberGuild( attacker ), victimGuild = GetMemberGuild( victim );
	if( !attackerGuild || !victimGuild || attackerGuild.id === victimGuild.id || !attackerGuild.IsAtWar( victimGuild ) ||
		!victimGuild.IsAtWar( attackerGuild ) )
		return;
	ExpireGuildWars( attackerGuild );
	if( !attackerGuild.IsAtWar( victimGuild ) )
		return;
	let guildState = ReadGuildState( attackerGuild ), warState = guildState.wars[victimGuild.id];
	if( warState && warState.limit )
	{
		warState.kills = ( warState.kills || 0 ) + 1;
		SaveGuildState( attackerGuild, guildState );
		if( warState.kills >= warState.limit )
		{
			SendGuildMessage( attackerGuild, "Victory against " + victimGuild.name + "!" );
			SendGuildMessage( victimGuild, "Defeated by " + attackerGuild.name + "." );
			EndGuildWar( attackerGuild, victimGuild, true );
		}
	}
}

function GetGuildRelationshipName( sourceGuild, targetGuild )
{
	let guildState = ReadGuildState( sourceGuild );
	const sourceFaction = TriggerEvent( 7511, "GetGuildFactionID", sourceGuild );
	const targetFaction = TriggerEvent( 7511, "GetGuildFactionID", targetGuild );
	if( sourceFaction && targetFaction && sourceFaction !== targetFaction ) return "Rival faction";
	if( sourceGuild.IsAtWar( targetGuild ) )
		return "War";
	if( sourceGuild.IsAlly( targetGuild ) )
		return "Ally";
	if( guildState.proposals[targetGuild.id] && guildState.proposals[targetGuild.id].key === GetGuildKey( targetGuild ) )
		return "Action needed";
	return "Neutral";
}

function DisplayGuildDiplomacyGump( pUser, guild, page, filter )
{
	if( !IsMember( pUser, guild ) )
		return;
	ExpireGuildWars( guild );
	filter = SanitizeGuildText( filter, 20 ).toLowerCase();
	let guildList = GetGuilds()
						.filter( listedGuild => listedGuild.id !== guild.id && listedGuild.numMembers > 0 &&
												listedGuild.name.toLowerCase().indexOf( filter ) !== -1 )
						.sort( ( firstGuild, secondGuild ) => firstGuild.name.localeCompare( secondGuild.name ) ),
		pageSize = 7;
	page = Math.max( 0, Math.min( Math.max( 0, Math.ceil( guildList.length / pageSize ) - 1 ), Number( page ) || 0 ) );
	let visibleRows = guildList.slice( page * pageSize, page * pageSize + pageSize ), guildGump = CreateGuildGump( "Guild diplomacy", 470 );
	AddGuildMenuTabs( guildGump );
	AddGuildTextEntry( guildGump, 22, 89, 370, 0, filter, 20 );
	AddGuildButton( guildGump, 410, 89, 60, "Search" );
	for( let rowIndex = 0; rowIndex < visibleRows.length; rowIndex++ )
	{
		AddGuildButton( guildGump, 22, 130 + rowIndex * 34, 400 + rowIndex,
						visibleRows[rowIndex].name + " [" + visibleRows[rowIndex].abbreviation + "]" );
		AddGuildText( guildGump, 388, 130 + rowIndex * 34, GetGuildRelationshipName( guild, visibleRows[rowIndex] ) );
	}
	if( page > 0 )
		AddGuildButton( guildGump, 22, 375, 61, "Previous" );
	if( ( page + 1 ) * pageSize < guildList.length )
		AddGuildButton( guildGump, 360, 375, 62, "Next" );
	if( ModernGuilds() && ReadGuildState( guild ).alliance )
	{
		AddGuildButton( guildGump, 22, 413, 63, "Alliance roster" );
		if( GetGuildRank( pUser, guild ) === 4 )
			AddGuildButton( guildGump, 320, 413, 64, "Leave alliance" );
	}
	SetGuildMenuContext( pUser, "diplomacy", guild,
						 { page : page, filter : filter, rows : visibleRows.map( listedGuild => listedGuild.id ) } );
	SendGuildGump( guildGump, pUser );
}

function DisplayOtherGuildGump( pUser, guild, otherGuild )
{
	if( !IsMember( pUser, guild ) || !otherGuild || guild.id === otherGuild.id )
		return;
	let guildGump = CreateGuildGump( "Diplomacy: " + otherGuild.name, 405 ), canManage = CanManageDiplomacy( pUser, guild ),
		guildState = ReadGuildState( guild ), incoming = guildState.proposals[otherGuild.id];
	AddGuildText( guildGump, 22, 54, "Relationship: " + GetGuildRelationshipName( guild, otherGuild ) );
	AddGuildText( guildGump, 22, 84, "Members: " + otherGuild.numMembers );
	const factionLabel = TriggerEvent( 7511, "GetGuildFactionLabel", otherGuild );
	if( factionLabel ) AddGuildText( guildGump, 300, 84, "Faction: " + factionLabel );
	if( canManage )
	{
		if( incoming && incoming.key === GetGuildKey( otherGuild ) )
		{
			AddGuildText( guildGump, 22, 116, "Incoming " + incoming.kind + " proposal" );
			if( incoming.kind === "war" )
				AddGuildText( guildGump, 22, 140, "Hours: " + incoming.hours + " | Kills: " + incoming.kills );
			AddGuildButton( guildGump, 22, 174, 65, "Accept" );
			AddGuildButton( guildGump, 260, 174, 66, "Decline" );
		}
		else if( guild.IsAtWar( otherGuild ) )
			AddGuildButton( guildGump, 22, 174, 67, "Propose peace" );
		else if( guild.IsAlly( otherGuild ) )
		{
			if( !ModernGuilds() )
				AddGuildButton( guildGump, 22, 174, 68, "End alliance" );
		}
		else
		{
			AddGuildButton( guildGump, 22, 174, 69, "Propose war" );
			if( TriggerEvent( 7511, "CanFactionGuildAlliance", guild, otherGuild ) === true )
				AddGuildButton( guildGump, 22, 210, 70, "Propose alliance" );
		}
		let outgoing = ReadGuildState( otherGuild ).proposals[guild.id];
		if( outgoing && outgoing.key === GetGuildKey( guild ) )
			AddGuildButton( guildGump, 22, 248, 71, "Withdraw proposal" );
	}
	AddGuildButton( guildGump, 22, 350, 12, "Back to diplomacy" );
	SetGuildMenuContext( pUser, "other", guild, { id : otherGuild.id, key : GetGuildKey( otherGuild ) } );
	SendGuildGump( guildGump, pUser );
}

function ProposeGuildAgreement( sourceGuild, otherGuild, kind, options )
{
	if( kind === "alliance" && TriggerEvent( 7511, "CanFactionGuildAlliance", sourceGuild, otherGuild ) !== true )
	{
		SendGuildMessage( sourceGuild, "Your guilds have incompatible faction affiliations." );
		return;
	}
	let guildState = ReadGuildState( otherGuild );
	guildState.proposals[sourceGuild.id] = {
		key : GetGuildKey( sourceGuild ),
		kind : kind,
		hours : options.hours || 0,
		kills : options.kills || 0,
		name : options.name || ""
	};
	SaveGuildState( otherGuild, guildState );
	SendGuildMessage( otherGuild, sourceGuild.name + " sent a " + kind + " proposal." );
}

function AcceptGuildProposal( recipientGuild, otherGuild )
{
	let guildState = ReadGuildState( recipientGuild ), proposal = guildState.proposals[otherGuild.id];
	if( !proposal || proposal.key !== GetGuildKey( otherGuild ) )
		return;
	if( proposal.kind === "war" && !recipientGuild.IsAlly( otherGuild ) && !recipientGuild.IsAtWar( otherGuild ) )
	{
		let proposerState = ReadGuildState( otherGuild ), warEndTime = proposal.hours ? Date.now() + proposal.hours * 3600000 : 0;
		guildState.wars[otherGuild.id] = { key : GetGuildKey( otherGuild ), end : warEndTime, limit : proposal.kills, kills : 0 };
		proposerState
			.wars[recipientGuild.id] = { key : GetGuildKey( recipientGuild ), end : warEndTime, limit : proposal.kills, kills : 0 };
		SaveGuildState( otherGuild, proposerState );
		SetGuildRelation( recipientGuild.id, otherGuild.id, 1 );
		SetGuildRelation( otherGuild.id, recipientGuild.id, 1 );
	}
	else if( proposal.kind === "peace" && recipientGuild.IsAtWar( otherGuild ) )
	{
		EndGuildWar( recipientGuild, otherGuild, true );
		guildState = ReadGuildState( recipientGuild );
	}
	else if( proposal.kind === "alliance" && !recipientGuild.IsAtWar( otherGuild ) )
	{
		if( TriggerEvent( 7511, "CanFactionGuildAlliance", recipientGuild, otherGuild ) !== true )
		{
			SendGuildMessage( recipientGuild, "The proposed alliance has incompatible faction affiliations." );
			return;
		}
		if( ModernGuilds() )
		{
			let proposerState = ReadGuildState( otherGuild );
			if( guildState.alliance || !IsAllianceLeader( otherGuild ) )
				return;
			let guildAlliance = proposerState.alliance || {
				key : GetGuildKey( otherGuild ) + ":alliance:" + Date.now(),
				leader : otherGuild.id,
				name : proposal.name || otherGuild.name
			};
			let members = GetAllianceGuilds( guildAlliance );
			if( !members.length )
				members = [ otherGuild ];
			if( members.some( alliedGuild => recipientGuild.IsAtWar( alliedGuild ) || alliedGuild.IsAtWar( recipientGuild ) ||
				TriggerEvent( 7511, "CanFactionGuildAlliance", recipientGuild, alliedGuild ) !== true ))
				return;
			proposerState.alliance = guildAlliance;
			guildState.alliance = guildAlliance;
			SaveGuildState( otherGuild, proposerState );
			for( let alliedGuildMember of members )
			{
				SetGuildRelation( recipientGuild.id, alliedGuildMember.id, 2 );
				SetGuildRelation( alliedGuildMember.id, recipientGuild.id, 2 );
			}
		}
		else
		{
			SetGuildRelation( recipientGuild.id, otherGuild.id, 2 );
			SetGuildRelation( otherGuild.id, recipientGuild.id, 2 );
		}
	}
	else
		return;
	delete guildState.proposals[otherGuild.id];
	SaveGuildState( recipientGuild, guildState );
	SendGuildMessage( recipientGuild, "Diplomacy agreement with " + otherGuild.name + " accepted." );
	SendGuildMessage( otherGuild, recipientGuild.name + " accepted your proposal." );
}

function DisplayGuildAgreementGump( pUser, guild, otherGuild, kind )
{
	let guildGump = CreateGuildGump( kind === "war" ? "War terms" : "Alliance proposal", 235 );
	AddGuildText( guildGump, 22, 53, "To: " + otherGuild.name );
	if( kind === "war" )
	{
		AddGuildText( guildGump, 22, 87, "Duration in hours (0 = unlimited)" );
		AddGuildTextEntry( guildGump, 400, 87, 110, 0, "0", 5 );
		AddGuildText( guildGump, 22, 122, "Kills to win (0 = unlimited)" );
		AddGuildTextEntry( guildGump, 400, 122, 110, 1, "0", 5 );
	}
	else
	{
		AddGuildText( guildGump, 22, 87, "Alliance name" );
		AddGuildTextEntry( guildGump, 180, 87, 340, 0,
						   ReadGuildState( guild ).alliance ? ReadGuildState( guild ).alliance.name : guild.name, 20 );
	}
	AddGuildButton( guildGump, 22, 175, 72, "Send proposal" );
	AddGuildButton( guildGump, 275, 175, 12, "Cancel" );
	SetGuildMenuContext( pUser, "terms", guild, { id : otherGuild.id, key : GetGuildKey( otherGuild ), kind : kind } );
	SendGuildGump( guildGump, pUser );
}

function DisplayGuildAllianceGump( pUser, guild )
{
	let guildAlliance = ReadGuildState( guild ).alliance;
	if( !guildAlliance )
		return;
	let guildGump = CreateGuildGump( "Alliance: " + guildAlliance.name, 430 );
	AddGuildMenuTabs( guildGump );
	let members = GetAllianceGuilds( guildAlliance );
	for( let rowIndex = 0; rowIndex < Math.min( 10, members.length ); rowIndex++ )
		AddGuildText( guildGump, 22, 87 + rowIndex * 28,
					  members[rowIndex].name + ( members[rowIndex].id === guildAlliance.leader ? " (Leader)" : "" ) );
	SetGuildMenuContext( pUser, "alliance", guild );
	SendGuildGump( guildGump, pUser );
}

function MoveGuildStone( pUser, guild )
{
	if( ModernGuilds() || GetGuildRank( pUser, guild ) !== 4 || !ValidateObject( guild.stone ) || guild.stone.id !== 0x0ED5 )
		return;
	let iOldStone = guild.stone,
		iTransportStone = CreateBlankItem( pUser.socket, pUser, 1, "Guildstone transporter", 0x1869, 0, "ITEM", true );
	if( !IsInPlayerPack( pUser, iTransportStone ) )
	{
		if( ValidateObject( iTransportStone ) )
			iTransportStone.Delete();
		return;
	}
	iTransportStone.type = 202;
	iTransportStone.more = guild.id;
	guild.stone = iTransportStone;
	iOldStone.Delete();
	pUser.SysMessage( "Use the transporter in a house you own." );
}

function TransportStone( pUser, iTransportStone )
{
	let guild = GetMemberGuild( pUser );
	if( !guild || GetGuildRank( pUser, guild ) !== 4 || !ValidateObject( guild.stone ) || guild.stone.serial !== iTransportStone.serial ||
		!IsInPlayerPack( pUser, iTransportStone ) || !TriggerEvent( 5022, "CanPlaceGuildStone", pUser, iTransportStone ) )
		return;
	if( CreateGuildStone( pUser, guild ) )
		iTransportStone.Delete();
}
// Route gump replies only after checking the player and the saved menu context.
function onGumpPress( pSocket, buttonID, gumpData )
{
	let pUser = pSocket.currentChar;
	if( !CanUseGuildMenu( pUser ) || buttonID === 0 )
		return;
	let menuContext = GetGuildMenuContext( pUser );
	if( !menuContext )
		return;
	pUser.SetTempTag( "GuildMenu", null );
	let menuDetails = menuContext.extra || {};
	let guild = GetMemberGuild( pUser );
	function getEntryText( entryID )
	{
		for( let entryIndex = 0; entryIndex < 16; entryIndex++ )
		{
			let field = gumpData.getID( entryIndex );
			if( field < 0 )
				break;
			if( field === entryID )
				return TrimGuildText( gumpData.getEdit( entryIndex ), 100 );
		}
		return "";
	}

	if( menuContext.page === "create" && !pUser.guild )
	{
		HandleGuildCreationGump( pUser, buttonID, menuDetails, getEntryText );
		return;
	}
	if( menuContext.page === "invite" && !pUser.guild )
	{
		HandleGuildInvitationGump( pUser, buttonID );
		return;
	}
	if( !guild || guild.id !== menuContext.id || GetGuildKey( guild ) !== menuContext.key )
		return;
	let playerRank = GetGuildRank( pUser, guild );
	if( buttonID === 10 )
	{
		DisplayGuildInfoGump( pUser, guild );
		return;
	}
	if( buttonID === 11 )
	{
		DisplayGuildRosterGump( pUser, guild, 0 );
		return;
	}
	if( buttonID === 12 )
	{
		DisplayGuildDiplomacyGump( pUser, guild, 0, "" );
		return;
	}
	if( menuContext.page === "info" )
	{
		HandleGuildInfoGump( pUser, guild, buttonID, playerRank );
		return;
	}
	if( menuContext.page === "edit" && playerRank === 4 )
	{
		HandleGuildEditGump( pUser, guild, buttonID, getEntryText );
		return;
	}
	if( menuContext.page === "roster" )
	{
		HandleGuildRosterGump( pSocket, pUser, guild, buttonID, playerRank, menuDetails );
		return;
	}
	if( menuContext.page === "candidates" && playerRank === 4 )
	{
		HandleGuildCandidatesGump( pUser, guild, buttonID, menuDetails );
		return;
	}
	if( menuContext.page === "member" )
	{
		HandleGuildMemberGump( pUser, guild, buttonID, playerRank, menuDetails, getEntryText );
		return;
	}
	if( menuContext.page === "confirm" && buttonID === 46 )
	{
		HandleGuildConfirmGump( pUser, guild, playerRank, menuDetails );
		return;
	}
	if( menuContext.page === "diplomacy" )
	{
		HandleGuildDiplomacyGump( pUser, guild, buttonID, playerRank, menuDetails, getEntryText );
		return;
	}
	if( ( menuContext.page === "other" || menuContext.page === "terms" ) && CanManageDiplomacy( pUser, guild ) )
	{
		HandleGuildAgreementGump( pUser, guild, buttonID, menuContext, menuDetails, getEntryText );
		return;
	}
}

// Individual guild menu response handlers.

function HandleGuildCreationGump( pUser, buttonID, menuDetails, getEntryText )
{
	if( buttonID === 100 )
		CreateGuild( pUser, menuDetails, getEntryText( 0 ), getEntryText( 1 ) );
	else if( buttonID === 101 )
	{
		pUser.SetTag( "GuildIgnoreInvites", !pUser.GetTag( "GuildIgnoreInvites" ) );
		DisplayGuildCreationGump( pUser, menuDetails.deed ? CalcItemFromSer( menuDetails.deed ) : null );
	}
}

function HandleGuildInvitationGump( pUser, buttonID )
{
	if( buttonID === 50 )
		AcceptGuildInvitation( pUser );
	else if( buttonID === 51 )
		pUser.SetTempTag( "GuildInvite", null );
}

function HandleGuildInfoGump( pUser, guild, buttonID, playerRank )
{
	if( buttonID === 20 )
	{
		if( !ModernGuilds() && guild.type !== 0 )
			pUser.guildToggle = true;
		else
			pUser.guildToggle = !pUser.guildToggle;
		pUser.Refresh();
		DisplayGuildInfoGump( pUser, guild );
	}
	else if( buttonID === 21 && playerRank === 4 )
		DisplayGuildEditGump( pUser, guild );
	else if( buttonID === 22 )
		DisplayGuildConfirmationGump( pUser, guild, "resign", pUser.serial, "Leave your guild?" );
	else if( buttonID === 24 && playerRank === 4 )
		MoveGuildStone( pUser, guild );
	else if( buttonID === 26 && playerRank === 4 && TriggerEvent( 7511, "GetGuildFactionID", guild ))
	{
		DisplayGuildConfirmationGump( pUser, guild, "factionleave", pUser.serial, ReadGuildState( guild ).factionLeaveAt ? "Cancel the guild's faction resignation?" : "Resign the entire guild from its faction?" );
	}
	else if( buttonID === 25 && ModernGuilds() )
	{
		pUser.SetTag( "GuildIgnoreInvites", !pUser.GetTag( "GuildIgnoreInvites" ) );
		DisplayGuildInfoGump( pUser, guild );
	}
}

function HandleGuildEditGump( pUser, guild, buttonID, getEntryText )
{
	if( buttonID === 113 )
	{
		let modernGuilds = ModernGuilds();
		if( !modernGuilds )
		{
			let name = getEntryText( 0 ), abbreviation = getEntryText( 1 );
			if( !ValidGuildName( name, abbreviation ) || !GuildNameAvailable( name, abbreviation, guild.id ) )
			{
				pUser.SysMessage( "Invalid or duplicate name." );
				DisplayGuildEditGump( pUser, guild );
				return;
			}
			guild.name = name;
			guild.abbreviation = abbreviation;
		}
		guild.charter = SanitizeGuildText( getEntryText( 2 ), 50 );
		guild.webPage = SanitizeGuildText( getEntryText( 3 ), 50 );
		DisplayGuildInfoGump( pUser, guild );
	}
	else if( !ModernGuilds() && buttonID >= 114 && buttonID <= 116 )
	{
		if( buttonID !== 114 && TriggerEvent( 7511, "GetGuildFactionID", guild ))
		{
			pUser.SysMessage( "Faction guilds must remain standard guilds." );
			return;
		}
		guild.type = buttonID - 114;
		for( let pMember of guild.members.map( serial => CalcCharFromSer( serial ) ) )
			if( IsMember( pMember, guild ) && guild.type !== 0 )
			{
				pMember.guildToggle = true;
				pMember.Refresh();
			}
		DisplayGuildEditGump( pUser, guild );
	}
}

function HandleGuildRosterGump( pSocket, pUser, guild, buttonID, playerRank, menuDetails )
{
	if( buttonID === 30 || buttonID === 31 )
		DisplayGuildRosterGump( pUser, guild, menuDetails.page + ( buttonID === 30 ? -1 : 1 ) );
	else if( buttonID === 32 && CanInviteGuildMember( pUser, guild ) )
	{
		SetGuildMenuContext( pUser, "target", guild );
		pSocket.CustomTarget( 0, "Select the player to invite." );
	}
	else if( buttonID === 33 && playerRank === 4 )
		DisplayGuildCandidatesGump( pUser, guild, 0 );
	else if( buttonID >= 200 && buttonID < 200 + menuDetails.rows.length )
		DisplayGuildMemberGump( pUser, guild, CalcCharFromSer( menuDetails.rows[buttonID - 200] ) );
}

function HandleGuildCandidatesGump( pUser, guild, buttonID, menuDetails )
{
	if( buttonID === 34 || buttonID === 35 )
	{
		DisplayGuildCandidatesGump( pUser, guild, Math.max( 0, menuDetails.page + ( buttonID === 34 ? -1 : 1 ) ) );
		return;
	}
	let acceptCandidate = buttonID >= 300 && buttonID < 300 + menuDetails.rows.length,
		declineCandidate = buttonID >= 320 && buttonID < 320 + menuDetails.rows.length;
	if( acceptCandidate || declineCandidate )
	{
		let pMember = CalcCharFromSer( menuDetails.rows[buttonID - ( acceptCandidate ? 300 : 320 )] );
		if( IsGuildPlayer( pMember ) && pMember.guild && pMember.guild.id === guild.id &&
			guild.recruits.indexOf( pMember.serial ) !== -1 )
		{
			if( acceptCandidate )
			{
				if( TriggerEvent( 7511, "CanJoinFactionGuild", pMember, guild ) !== true )
				{
					pUser.SysMessage( "That candidate is not eligible for this guild's faction affiliation." );
					DisplayGuildCandidatesGump( pUser, guild, 0 );
					return;
				}
				guild.RecruitToMember( pMember );
				if( TriggerEvent( 7511, "EnrollGuildRecruit", pMember, guild ) !== true )
				{
					RemoveGuildMember( guild, pMember );
					pUser.SysMessage( "Faction enrollment could not be completed." );
					DisplayGuildCandidatesGump( pUser, guild, 0 );
					return;
				}
				SetGuildRank( pMember, guild, 1 );
				pMember.guildToggle = true;
				pMember.guildFealty = pMember.serial;
				pMember.Refresh();
			}
			else
				guild.RemoveRecruit( pMember );
		}
		DisplayGuildCandidatesGump( pUser, guild, 0 );
	}
}

function HandleGuildMemberGump( pUser, guild, buttonID, playerRank, menuDetails, getEntryText )
{
	let pMember = CalcCharFromSer( menuDetails.serial );
	if( !IsMember( pMember, guild ) )
		return;
	let memberRank = GetGuildRank( pMember, guild );
	if( buttonID === 40 && playerRank >= 1 && memberRank >= 1 && pMember.serial !== pUser.serial )
	{
		pUser.guildFealty = pMember.serial;
		ElectGuildLeader( guild, false );
	}
	else if( buttonID === 41 && playerRank === 4 && memberRank < 3 && ModernGuilds() )
		SetGuildRank( pMember, guild, memberRank + 1 );
	else if( buttonID === 42 && playerRank === 4 && memberRank > 0 && memberRank < 4 && ModernGuilds() )
		SetGuildRank( pMember, guild, memberRank - 1 );
	else if( ( buttonID === 43 || buttonID === 44 ) && playerRank === 4 && pMember.serial !== pUser.serial )
	{
		DisplayGuildConfirmationGump( pUser, guild, buttonID === 43 ? "transfer" : "dismiss", pMember.serial,
					 buttonID === 43 ? "Transfer guild leadership?" : "Dismiss this member?" );
		return;
	}
	else if( buttonID === 45 && ( playerRank === 4 || pUser.serial === pMember.serial ) )
	{
		pMember.guildTitle = SanitizeGuildText( getEntryText( 0 ), 25 );
		pMember.Refresh();
	}
	DisplayGuildMemberGump( pUser, guild, pMember );
}

function HandleGuildConfirmGump( pUser, guild, playerRank, menuDetails )
{
	if( menuDetails.action === "resign" && menuDetails.serial === pUser.serial )
		RemoveGuildMember( guild, pUser );
	else if( menuDetails.action === "factionleave" && playerRank === 4 && menuDetails.serial === pUser.serial )
	{
		TriggerEvent( 7511, "GuildFactionLeaveRequest", pUser, guild );
		DisplayGuildInfoGump( pUser, guild );
	}
	else if( menuDetails.action === "alliance" && playerRank === 4 )
	{
		LeaveGuildAlliance( guild );
		DisplayGuildInfoGump( pUser, guild );
	}
	else if( playerRank === 4 )
	{
		let pMember = CalcCharFromSer( menuDetails.serial );
		if( IsMember( pMember, guild ) && pMember.serial !== pUser.serial )
		{
			if( menuDetails.action === "dismiss" )
				RemoveGuildMember( guild, pMember );
			else if( menuDetails.action === "transfer" )
			{
				SetGuildRank( pUser, guild, 3 );
				guild.master = pMember;
				SetGuildRank( pMember, guild, 3 );
				SendGuildMessage( guild, pMember.name + " is now the guild leader." );
			}
			DisplayGuildInfoGump( pUser, guild );
		}
	}
}

function HandleGuildDiplomacyGump( pUser, guild, buttonID, playerRank, menuDetails, getEntryText )
{
	if( buttonID === 60 )
		DisplayGuildDiplomacyGump( pUser, guild, 0, getEntryText( 0 ) );
	else if( buttonID === 61 || buttonID === 62 )
		DisplayGuildDiplomacyGump( pUser, guild, menuDetails.page + ( buttonID === 61 ? -1 : 1 ), menuDetails.filter );
	else if( buttonID >= 400 && buttonID < 400 + menuDetails.rows.length )
		DisplayOtherGuildGump( pUser, guild, FindGuildByID( menuDetails.rows[buttonID - 400] ) );
	else if( buttonID === 63 )
		DisplayGuildAllianceGump( pUser, guild );
	else if( buttonID === 64 && playerRank === 4 )
		DisplayGuildConfirmationGump( pUser, guild, "alliance", 0, "Leave this alliance?" );
}

function HandleGuildAgreementGump( pUser, guild, buttonID, menuContext, menuDetails, getEntryText )
{
	let otherGuild = FindGuildByID( menuDetails.id );
	if( !otherGuild || GetGuildKey( otherGuild ) !== menuDetails.key || otherGuild.id === guild.id )
		return;
	if( menuContext.page === "terms" && buttonID === 72 )
	{
		if( guild.IsAtWar( otherGuild ) || guild.IsAlly( otherGuild ) )
			return;
		if( menuDetails.kind === "war" )
		{
			let warHours = Number( getEntryText( 0 ) ), warKills = Number( getEntryText( 1 ) );
			if( !Number.isInteger( warHours ) || !Number.isInteger( warKills ) || warHours < 0 || warKills < 0 ||
				warHours > guildConfig.maxWarHours || warKills > guildConfig.maxWarKills )
			{
				pUser.SysMessage( "Invalid war terms." );
				return;
			}
			ProposeGuildAgreement( guild, otherGuild, "war", { hours : warHours, kills : warKills } );
		}
		else if( !ModernGuilds() || IsAllianceLeader( guild ) )
		{
			let name = SanitizeGuildText( getEntryText( 0 ), 20 );
			if( !name )
				return;
			ProposeGuildAgreement( guild, otherGuild, "alliance", { name : name } );
		}
	}
	else if( menuContext.page === "other" )
	{
		if( buttonID === 65 )
			AcceptGuildProposal( guild, otherGuild );
		else if( buttonID === 66 )
		{
			let guildState = ReadGuildState( guild );
			delete guildState.proposals[otherGuild.id];
			SaveGuildState( guild, guildState );
		}
		else if( buttonID === 67 && guild.IsAtWar( otherGuild ) )
			ProposeGuildAgreement( guild, otherGuild, "peace", {} );
		else if( buttonID === 68 && !ModernGuilds() && guild.IsAlly( otherGuild ) )
		{
			SetGuildRelation( guild.id, otherGuild.id, 0 );
			SetGuildRelation( otherGuild.id, guild.id, 0 );
		}
		else if( ( buttonID === 69 || buttonID === 70 ) && !guild.IsAtWar( otherGuild ) && !guild.IsAlly( otherGuild ) )
		{
			DisplayGuildAgreementGump( pUser, guild, otherGuild, buttonID === 69 ? "war" : "alliance" );
			return;
		}
		else if( buttonID === 71 )
		{
			let guildState = ReadGuildState( otherGuild );
			delete guildState.proposals[guild.id];
			SaveGuildState( otherGuild, guildState );
		}
	}
	DisplayOtherGuildGump( pUser, guild, otherGuild );
}
