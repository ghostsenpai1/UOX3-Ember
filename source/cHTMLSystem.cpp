// HTML Template

#include "uox3.h"
#include "cHTMLSystem.h"
#include "cVersionClass.h"
#include "cGuild.h"
#include "townregion.h"
#include "cRaces.h"
#include "cServerDefinitions.h"
#include "ssection.h"
#include "CGump.h"
#include "scriptc.h"
#include "CPacketSend.h"
#include "ObjectFactory.h"
#include "osunique.hpp"
#include "CJSMapping.h"
#include "cScript.h"
#include "AtomicFile.h"
#include <ctime>
cHTMLTemplates *HTMLTemplates;

cHTMLTemplate::cHTMLTemplate() : updateTimer( 60 ), loaded( false ), type( ETT_INVALIDTEMPLATE ), scheduledUpdate( 0 )
{
	name			= "";
	content			= "";
	outputFile.reserve( MAX_PATH );
	inputFile.reserve( MAX_PATH );
}

cHTMLTemplate::~cHTMLTemplate()
{

}

std::string GetUptime( void )
{
	UI64 total	= (cwmWorldState->GetUICurrentTime() - cwmWorldState->GetStartTime() ) / 1000;
	UI64 ho		= total / 3600;
	total		-= ho * 3600;
	UI64 mi		= total / 60;
	total		-= mi * 60;
	UI64 se		= total;
	total		= 0;
	std::string builtString = "";
	if( ho < 10 )
	{
		builtString += std::string( "0" );
	}
	builtString += oldstrutil::number( ho ) + ":";
	if( mi < 10 )
	{
		builtString += std::string( "0" );
	}
	builtString += oldstrutil::number( mi ) + std::string(":");
	if( se < 10 )
	{
		builtString += std::string( "0" );
	}
	builtString += oldstrutil::number( se );
	return builtString;
}

bool CountNPCFunctor( CBaseObject *a, UI32 &b, [[maybe_unused]] void *extraData )
{
	bool retVal = true;
	if( ValidateObject( a ))
	{
		CChar *j = static_cast<CChar *>( a );
		if( j->IsNpc() )
		{
			++b;
		}
	}
	return retVal;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	cHTMLTemplate::Process()
//|	Date		-	1/18/2003 4:43:17 AM
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-
//|
//|	Changes		-	08062003 -  For the record this is some of the
//|									most fucked up shit I have EVER SEEN!! Written to truely
//|									handle multiple Templates.
//o------------------------------------------------------------------------------------------------o
void cHTMLTemplate::Process( void )
{
	const bool online = cwmWorldState->GetKeepRun();
	if( online && type == ETT_OFFLINE ) return;
	if( type == ETT_INVALIDTEMPLATE || outputFile.empty() ) return;
	if( !inputFile.empty() && !loaded )
	{
		LoadTemplate();
		if( !loaded ) return;
	}
	auto script = JSMapping ? JSMapping->GetScript( scriptId ) : nullptr;
	if( !script )
	{
		Console.Error( "HTML renderer script missing: " + oldstrutil::number( scriptId ));
		return;
	}
	// No client addresses, account names or live positions in website snapshots.
	HTMLPageData data;
	auto &values = data.values;
	auto number = [&]( const char *key, auto value ) { values.emplace_back( key, oldstrutil::number( value )); };
	values.emplace_back( "online", online ? "true" : "false" );
	values.emplace_back( "servername", cwmWorldState->ServerData()->ServerName() );
	std::string version = CVersionClass::GetVersion();
	version += "."; version += CVersionClass::GetBuild(); version += " ["; version += OS_STR; version += "]";
	values.emplace_back( "version", version );
	values.emplace_back( "serverip", cwmWorldState->ServerData()->ExternalIP() );
	number( "serverport", cwmWorldState->ServerData()->ServerPort() );
	number( "updatetime", online ? updateTimer : 0 );
	number( "accounts", Accounts->size() );
	number( "charcount", ObjectFactory::GetSingleton().CountOfObjects( OT_CHAR ));
	number( "itemcount", ObjectFactory::GetSingleton().CountOfObjects( OT_ITEM ));
	UI32 npcCount = 0;
	if( online ) ObjectFactory::GetSingleton().IterateOver( OT_CHAR, npcCount, nullptr, &CountNPCFunctor );
	number( "npcs", npcCount );
	values.emplace_back( "uptime", GetUptime() );
	char timeStr[256];
	RealTime( timeStr ); values.emplace_back( "time", online ? timeStr : "Down" );
	RealTime24( timeStr ); values.emplace_back( "24time", online ? timeStr : "Down" );
	values.emplace_back( "tstamp", online ? oldstrutil::number( std::time( nullptr )) : "Down" );
	UI32 gm = 0, counselor = 0, player = 0;
	if( online )
	{
		for( auto &socket : Network->connClients )
		{
			if( !socket ) continue;
			auto character = socket->CurrcharObj();
			if( !ValidateObject( character )) continue;
			const bool staff = character->IsGM() || character->IsCounselor();
			if( character->IsGM() ) ++gm;
			else if( character->IsCounselor() ) ++counselor;
			else ++player;
			if( staff && type != ETT_GMSTATUS ) continue;
			data.players.push_back({ { "playername", character->GetName() }, { "playertitle", character->GetTitle() },
				{ "playerrace", Races->Name( character->GetRace() ) }, { "playerregion", character->GetRegion() ? character->GetRegion()->GetName() : "" } });
		}
		for( const auto &entry : GuildSys->AllGuilds() )
		{
			if( !entry.second ) continue;
			data.guilds.push_back({ { "guildid", oldstrutil::number( entry.first ) }, { "guildname", entry.second->Name() },
				{ "guildmembercount", oldstrutil::number( entry.second->NumMembers() ) } });
		}
	}
	number( "online_gms", gm ); number( "online_couns", counselor );
	number( "online_player", player ); number( "online_all", gm + counselor + player );
	number( "guildcount", data.guilds.size() );
	if( online && ( type == ETT_GMSTATUS || content.find( "%performance" ) != std::string::npos || content.find( "%simcycles" ) != std::string::npos ))
	{
		auto profile = cwmWorldState->ServerProfile();
		const auto sample = [&]( const char *key, auto total, auto count )
		{
			values.emplace_back( std::string( key ) + "Time", count ? std::to_string( static_cast<double>( total ) / count ) : "0" );
			values.emplace_back( std::string( key ) + "Count", oldstrutil::number( count ));
		};
		sample( "network", profile->NetworkTime(), profile->NetworkTimeCount() );
		sample( "timer", profile->TimerTime(), profile->TimerTimeCount() );
		sample( "auto", profile->AutoTime(), profile->AutoTimeCount() );
		sample( "loop", profile->LoopTime(), profile->LoopTimeCount() );
	}
	std::string rendered;
	if( !script->RenderHTMLPage( page, content, data, rendered ))
	{
		Console.Error( "HTML renderer failed for " + name );
		return;
	}
	if( !AtomicFile::CommitBatch({ { outputFile, std::move( rendered ) } }).success )
		Console.Error( "Could not publish HTML page " + outputFile );
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	cHTMLTemplate::Poll()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Updates the page if needed
//o------------------------------------------------------------------------------------------------o
void cHTMLTemplate::Poll( void )
{
	if( scheduledUpdate < cwmWorldState->GetUICurrentTime() || !cwmWorldState->GetKeepRun() )
	{
		Process();
		scheduledUpdate = BuildTimeValue( updateTimer );
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	cHTMLTemplate::LoadTemplate()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Loads the Template into memory
//|
//|	Changes		-	08062003 - Updated this member function to actually handle
//|									loading the different templates for use later.
//o------------------------------------------------------------------------------------------------o
void cHTMLTemplate::LoadTemplate( void )
{
	content = "";

	std::ifstream InputFile1( inputFile.c_str() );

	if( !InputFile1.is_open() )
	{
		Console.Error( oldstrutil::format( "Couldn't open HTML Template File %s", inputFile.c_str() ));
		return;
	}

	while( !InputFile1.eof() && !InputFile1.fail() )
	{
		std::string Line;
		std::getline( InputFile1, Line );
		content += Line + "\n";
	}

	InputFile1.close();

	loaded = true;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	cHTMLTemplate::UnloadTemplate()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Unloads the Template (i.e. for reloading)
//|
//|	Changes		-	08062003 - Updated to properly unload a template
//|								and to unload the correect template, instead of just the
//|								status template.
//o------------------------------------------------------------------------------------------------o
void cHTMLTemplate::UnloadTemplate( void )
{
	content = "";
	loaded = false;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	cHTMLTemplate::Load( CScriptSection *found )
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Loads the HTML Template from a CScriptSection
//o------------------------------------------------------------------------------------------------o
void cHTMLTemplate::Load( CScriptSection *found )
{
	for( const auto &sec : found->collection() )
	{
		auto tag = sec->tag;
		auto data = sec->data;
		auto UTag = oldstrutil::upper( tag );

		if( UTag == "UPDATE" )
		{
			updateTimer = static_cast<TIMERVAL>( std::stoull( data, nullptr, 0 ));
		}
		else if( UTag == "TYPE" )
		{
			auto UData = oldstrutil::upper( data );
			if( UData == "STATUS" )
			{
				type = ETT_ONLINE;
				if( page.empty() ) page = "status";
			}
			else if( UData == "OFFLINE" )
			{
				type = ETT_OFFLINE;
				if( page.empty() ) page = "offline";
			}
			else if( UData == "PLAYER" )
			{
				type = ETT_PLAYER;
				if( page.empty() ) page = "players";
			}
			else if( UData == "GUILD" )
			{
				type = ETT_GUILD;
				if( page.empty() ) page = "guilds";
			}
			else if( UData == "GMSTATUS" )
			{
				type = ETT_GMSTATUS;
				if( page.empty() ) page = "gmstatus";
			}
			else if( UData == "SCRIPT" )
			{
				type = ETT_SCRIPT;
			}
		}
		else if( UTag == "PAGE" )
		{
			page = data;
		}
		else if( UTag == "SCRIPT" )
		{
			scriptId = static_cast<UI16>( std::stoul( data, nullptr, 0 ));
		}
		else if( UTag == "INPUT" )
		{
			auto fullPath = cwmWorldState->ServerData()->Directory( CSDDP_DEFS ) + "html/" + data;
			//LOOKATME
			inputFile = oldstrutil::trim( fullPath ).substr( 0, MAX_PATH - 1 );
		}
		else if( UTag == "OUTPUT" )
		{
			auto fullPath = cwmWorldState->ServerData()->Directory( CSDDP_HTML ) + data;
			//LOOKATME
			outputFile = oldstrutil::trim( fullPath ).substr( 0, MAX_PATH - 1 );
		}
		else if( UTag == "NAME" )
		{
			name = data;
		}
	}

	scheduledUpdate = 0;
	loaded = false;
}


cHTMLTemplates::~cHTMLTemplates()
{
	Unload();
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	cHTMLTemplates::Load()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Loads the HTML Templates from the scripts
//o------------------------------------------------------------------------------------------------o
auto cHTMLTemplates::Load() -> void
{
	for( auto &toCheck : FileLookup->ScriptListings[html_def] )
	{
		if( toCheck )
		{
			size_t NumEntries = toCheck->NumEntries();
			if( NumEntries != 0 )
			{
				for( const auto &[entryName, found]: toCheck->collection() )
				{
					cHTMLTemplate *Template = new cHTMLTemplate();
					Template->Load( found );
					Templates.push_back( Template );
				}
			}
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	cHTMLTemplates::Unload()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Unloads all Templates
//o------------------------------------------------------------------------------------------------o
void cHTMLTemplates::Unload( void )
{
	if( Templates.empty() )
		return;

	for( size_t i = 0; i < Templates.size(); ++i )
	{
		delete Templates[ i ];
		Templates[i] = nullptr;
	}
	Templates.clear();
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	cHTMLTemplates::Poll()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Polls the templates for updates
//o------------------------------------------------------------------------------------------------o
void cHTMLTemplates::Poll( ETemplateType nTemplateId )
{
	std::vector<cHTMLTemplate *>::const_iterator tIter;
	for( tIter = Templates.begin(); tIter != Templates.end(); ++tIter )
	{
		cHTMLTemplate *toPoll = ( *tIter );
		if( toPoll != nullptr )
		{
			if( nTemplateId == -1 || toPoll->GetTemplateType() == nTemplateId )
			{
				toPoll->Poll();
			}
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	cHTMLTemplates::TemplateInfoGump()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Shows an information gump about current templates
//o------------------------------------------------------------------------------------------------o
void cHTMLTemplates::TemplateInfoGump( CSocket *mySocket )
{
	CGump InfoGump = CGump( false, false );

	InfoGump.SetSerial( 1 ); // Serial for the HTML Status Callback

	InfoGump.StartPage();
	// Add an exit button
	InfoGump.AddButton( 40, 300, cwmWorldState->ServerData()->ButtonCancel(), static_cast<UI16>( cwmWorldState->ServerData()->ButtonCancel() + 1 ), 1, 0, 0 );

	InfoGump.AddBackground( 0, 0, cwmWorldState->ServerData()->BackgroundPic(), 350, 350 );

	// 10 Max Templates per page
	UI32 Entries = 0; // Entries per page
	UI16 CurrentPage = 0; // Page

	for( UI32 i = 0; i < Templates.size(); ++i )
	{
		if( Entries == 0 )
		{
			// We should add a next button if we're not starting the first page
			if( CurrentPage != 0 )
			{
				InfoGump.AddButton( 300, 250, cwmWorldState->ServerData()->ButtonRight(), static_cast<UI16>( cwmWorldState->ServerData()->ButtonRight() + 1 ), 0, static_cast<UI16>( CurrentPage + 1 ), 0 );
			}

			CurrentPage = InfoGump.StartPage();
		}

		// If we're not on the first page add the "back" button
		if( CurrentPage > 1 )
		{
			InfoGump.AddButton( 30, 250, cwmWorldState->ServerData()->ButtonLeft(), static_cast<UI16>( cwmWorldState->ServerData()->ButtonLeft() + 1 ), 0, static_cast<UI16>( CurrentPage - 1 ), 0 );
		}

		++Entries;

		// ~25 pixel per entry

		InfoGump.AddText( 40, static_cast<UI16>( 40 + ( Entries - 1 ) * 25 ), cwmWorldState->ServerData()->LeftTextColour(), oldstrutil::format( "%s (%i)", Templates[ i ]->GetName().c_str(), i ));

		if( Entries == 5 )
		{
			Entries = 0;
		}
	}

	InfoGump.Send( mySocket );
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	cHTMLTemplate::GetName()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns the name of the Template
//o------------------------------------------------------------------------------------------------o
std::string cHTMLTemplate::GetName( void ) const
{
	return name;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	cHTMLTemplate::GetOutput()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Gets the Output Filename
//o------------------------------------------------------------------------------------------------o
std::string cHTMLTemplate::GetOutput( void ) const
{
	return outputFile;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	cHTMLTemplate::GetInput()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Gets the Input Filename
//o------------------------------------------------------------------------------------------------o
std::string cHTMLTemplate::GetInput( void ) const
{
	return inputFile;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	cHTMLTemplate::GetScheduledUpdate()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Gets the next scheduled Update time
//o------------------------------------------------------------------------------------------------o
TIMERVAL cHTMLTemplate::GetScheduledUpdate( void ) const
{
	return scheduledUpdate;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	cHTMLTemplate::GetUpdateTimer()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Gets the Update timer
//o------------------------------------------------------------------------------------------------o
TIMERVAL cHTMLTemplate::GetUpdateTimer( void ) const
{
	return updateTimer;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	cHTMLTemplate::GetTemplateType()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Gets the Template Type
//o------------------------------------------------------------------------------------------------o
ETemplateType cHTMLTemplate::GetTemplateType( void ) const
{
	return type;
}

