#ifndef UOX3_ATOMIC_FILE_H
#define UOX3_ATOMIC_FILE_H

#include <filesystem>
#include <future>
#include <string>
#include <vector>

namespace AtomicFile
{
struct PendingWrite
{
	std::filesystem::path target;
	std::string data;
};

struct BatchResult
{
	bool success = true;
	size_t filesCommitted = 0;
	std::vector<std::string> errors;
};

// Writes every payload to a temporary sibling before replacing any live file.
// Each replacement is atomic, so a failed or interrupted write cannot truncate
// the previously committed version of that file.
BatchResult CommitBatch( std::vector<PendingWrite> writes );
std::future<BatchResult> CommitBatchAsync( std::vector<PendingWrite> writes );
}

#endif // UOX3_ATOMIC_FILE_H
