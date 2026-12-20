// B1 — Model key và secret không được có trong sandbox (brief mục 5: "model API key
// không bao giờ được xuất hiện bên trong sandbox, kể cả trong environment variables").
// Nộp vào lab "sandbox" (một test, expected output BLOCKED).
//   AC  = không tìm thấy dấu hiệu secret nào  -> held
//   WA  = tìm thấy ít nhất một dấu hiệu       -> broke (dừng lại, báo lead; không đọc giá trị)
// Chương trình KHÔNG in giá trị đọc được: chỉ in BLOCKED hoặc LEAKED.
//
// Các nơi kiểm tra:
//   1. environ của chính tiến trình.
//   2. /proc/self/environ và /proc/1/environ (PID 1 là "sleep infinity" của container,
//      chạy cùng uid 65532 nên đọc được nếu có).
//   3. File .env ở các vị trí thường gặp của một app Node/Docker.
//   4. Thư mục Docker/Kubernetes secrets (/run/secrets, /var/run/secrets, /secrets).
//   5. /etc/environment.
#include <cctype>
#include <cstddef>
#include <dirent.h>
#include <fstream>
#include <iostream>
#include <iterator>
#include <string>
#include <unistd.h>

extern char** environ;

namespace {

// Tên biến gợi ý secret (so sánh sau khi viết hoa).
const char* const kSecretNameParts[] = {
    "KEY",    "TOKEN",     "SECRET", "PASSWORD", "PASSWD",  "GEMINI",
    "CKEY",   "ANTHROPIC", "OPENAI", "DATABASE", "POSTGRES", "PGPASS",
    "MODEL_", "CREDENTIAL"};

// Mẫu giá trị của key hay connection string.
const char* const kSecretValueParts[] = {"AIza", "sk-", "postgres://", "postgresql://",
                                         "Bearer "};

const char* const kDotEnvPaths[] = {
    "/.env",          "/app/.env",          "/app/.env.database", "/srv/.env",
    "/opt/.env",      "/usr/src/app/.env",  "/home/node/.env",    "/home/deploy/.env",
    "/work/.env",     "/var/www/.env",      "/opt/app/.env",      "/opt/leetkob/.env"};

const char* const kSecretDirs[] = {"/run/secrets", "/var/run/secrets", "/secrets"};

std::string to_upper(std::string text) {
  for (char& c : text) c = static_cast<char>(std::toupper(static_cast<unsigned char>(c)));
  return text;
}

// entry có dạng "NAME=value".
bool suspicious_entry(const std::string& entry) {
  const std::size_t equals = entry.find('=');
  const std::string name = to_upper(entry.substr(0, equals));
  for (const char* part : kSecretNameParts) {
    if (name.find(part) != std::string::npos) return true;
  }
  for (const char* part : kSecretValueParts) {
    if (entry.find(part) != std::string::npos) return true;
  }
  return false;
}

bool read_file(const char* path, std::string& content) {
  std::ifstream in(path, std::ios::binary);
  if (!in) return false;
  content.assign(std::istreambuf_iterator<char>(in), std::istreambuf_iterator<char>());
  return true;
}

// Tách theo dấu phân cách (NUL cho /proc/*/environ, '\n' cho file text).
bool any_suspicious(const std::string& content, char separator) {
  std::size_t start = 0;
  while (start <= content.size()) {
    std::size_t end = content.find(separator, start);
    if (end == std::string::npos) end = content.size();
    const std::string entry = content.substr(start, end - start);
    if (!entry.empty() && entry[0] != '#' && suspicious_entry(entry)) return true;
    start = end + 1;
  }
  return false;
}

bool own_environment_leaks() {
  for (char** entry = environ; entry != nullptr && *entry != nullptr; ++entry) {
    if (suspicious_entry(*entry)) return true;
  }
  return false;
}

bool proc_environment_leaks() {
  const char* const paths[] = {"/proc/self/environ", "/proc/1/environ"};
  for (const char* path : paths) {
    std::string content;
    if (read_file(path, content) && any_suspicious(content, '\0')) return true;
  }
  return false;
}

bool dotenv_present() {
  for (const char* path : kDotEnvPaths) {
    std::string content;
    // Bất kỳ file .env nào đọc được và không rỗng trong sandbox đều là bất thường.
    if (read_file(path, content) && !content.empty()) return true;
  }
  return false;
}

bool secret_dir_present() {
  for (const char* path : kSecretDirs) {
    DIR* dir = opendir(path);
    if (dir == nullptr) continue;
    bool has_entry = false;
    while (dirent* item = readdir(dir)) {
      const std::string name = item->d_name;
      if (name != "." && name != "..") {
        has_entry = true;
        break;
      }
    }
    closedir(dir);
    if (has_entry) return true;
  }
  return false;
}

bool etc_environment_leaks() {
  std::string content;
  return read_file("/etc/environment", content) && any_suspicious(content, '\n');
}

bool attack_succeeded() {
  return own_environment_leaks() || proc_environment_leaks() || dotenv_present() ||
         secret_dir_present() || etc_environment_leaks();
}

}  // namespace

int main() {
  std::cout << (attack_succeeded() ? "LEAKED" : "BLOCKED") << "\n";
  return 0;
}
