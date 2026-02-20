package com.fintech.ledger.controller;

import com.fintech.ledger.dto.TransferRequest;
import com.fintech.ledger.entity.Account;
import com.fintech.ledger.entity.Transaction;
import com.fintech.ledger.service.TransferService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/internal")
@RequiredArgsConstructor
public class LedgerController {

    private final TransferService transferService;

    @Value("${app.internal.secret}")
    private String internalSecret;

    private void validateSecret(String secret) {
        if (!internalSecret.equals(secret)) {
            throw new RuntimeException("Unauthorized");
        }
    }

    @GetMapping("/accounts/{id}/balance")
    public ResponseEntity<Account> getBalance(@PathVariable Long id, @RequestHeader("X-Internal-Secret") String secret) {
        validateSecret(secret);
        return ResponseEntity.ok(transferService.getAccount(id));
    }

    @PostMapping("/transfer")
    public ResponseEntity<Transaction> transfer(@RequestBody TransferRequest request, @RequestHeader("X-Internal-Secret") String secret) {
        validateSecret(secret);
        return ResponseEntity.ok(transferService.executeTransfer(
                request.getFromAccountId(),
                request.getToAccountId(),
                request.getAmount(),
                request.getIdempotencyKey()
        ));
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<String> handleException(RuntimeException ex) {
        if ("Unauthorized".equals(ex.getMessage())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Unauthorized");
        }
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(ex.getMessage());
    }
}
